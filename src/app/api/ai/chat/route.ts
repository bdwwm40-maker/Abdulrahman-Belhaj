import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { getSessionUser } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient, hasAdminClient } from "@/lib/supabase/admin";
import { llmConfig } from "@/lib/env";
import { ASSISTANT_MODES, SYSTEM_PROMPT, buildUserTurn, type RetrievedSource } from "@/lib/ai/prompts";
import { retrieve, leadingChunks, toSources } from "@/lib/ai/retrieval";
import { streamCompletion, LlmError, type ChatTurn } from "@/lib/ai/llm";
import { citedNumbers, parseQuiz, stripUnknownCitations } from "@/lib/ai/quiz";
import { dailyQuestionLimit, questionsToday } from "@/lib/ai/usage";

export const maxDuration = 300;

const bodySchema = z.object({
  conversationId: z.string().uuid().nullish(),
  message: z.string().trim().min(1).max(4000),
  mode: z.enum(ASSISTANT_MODES).default("explain"),
  courseId: z.string().uuid().nullish(),
  resourceId: z.string().uuid().nullish(),
});

export type ChatEvent =
  | { type: "conversation"; id: string; title: string }
  | { type: "sources"; sources: StoredSource[] }
  | { type: "delta"; text: string }
  | { type: "done"; messageId: string | null; grounded: boolean; refused: boolean; truncated: boolean; retrievalOnly: boolean }
  | { type: "error"; code: string };

export type StoredSource = Omit<RetrievedSource, "excerpt"> & { excerpt: string; cited?: boolean };

const FOCUS_MODES = new Set(["summarize", "quiz", "exam", "teach"]);

/**
 * Streams an assistant answer as NDJSON. Retrieval always runs against the
 * faculty library with the user's own permissions; when no LLM provider is
 * configured the endpoint honestly returns the retrieved excerpts only
 * ("retrieval-only" mode) instead of pretending to answer.
 */
export async function POST(request: NextRequest) {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  if (!hasAdminClient()) return NextResponse.json({ error: "not_configured" }, { status: 503 });
  const parsed = bodySchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "invalid_request" }, { status: 400 });
  const body = parsed.data;

  const llm = llmConfig();
  const supabase = await createClient();
  const admin = createAdminClient();

  // Daily limit (only when answers are generated; retrieval-only is free).
  if (llm.configured && !user.isAdmin) {
    const limit = await dailyQuestionLimit();
    if (limit > 0 && (await questionsToday(user.id)) >= limit) {
      return NextResponse.json({ error: "limit_reached", limit }, { status: 429 });
    }
  }

  // Conversation (RLS guarantees ownership).
  let conversationId = body.conversationId ?? null;
  let createdTitle: string | null = null;
  if (conversationId) {
    const { data } = await supabase.from("ai_conversations").select("id").eq("id", conversationId).maybeSingle();
    if (!data) return NextResponse.json({ error: "not_found" }, { status: 404 });
  } else {
    createdTitle = body.message.replace(/\s+/g, " ").slice(0, 80);
    const { data, error } = await supabase
      .from("ai_conversations")
      .insert({ user_id: user.id, title: createdTitle, mode: body.mode, course_id: body.courseId ?? null })
      .select("id")
      .single();
    if (error || !data) return NextResponse.json({ error: "failed" }, { status: 500 });
    conversationId = data.id;
  }

  // Scope: a course, or one library resource.
  let scopeNote: string | undefined;
  const scopedDocs: Parameters<typeof leadingChunks>[0] = [];
  if (body.courseId) {
    const { data: course } = await supabase.from("courses").select("code, name_ar, name_en").eq("id", body.courseId).maybeSingle();
    if (course) scopeNote = `The user is studying the course ${course.code} – ${course.name_ar}${course.name_en ? ` (${course.name_en})` : ""}. Prefer that course's materials.`;
  }
  if (body.resourceId) {
    const { data: res } = await supabase.from("resources").select("id, title, document_id").eq("id", body.resourceId).maybeSingle();
    if (res) {
      scopeNote = `The user is asking about the library resource "${res.title}".`;
      if (res.document_id) {
        const { data: acc } = await supabase.rpc("document_access", { p_document_id: res.document_id });
        if (acc?.[0]?.can_read) scopedDocs.push({ documentId: res.document_id, title: res.title, sourceType: "resource", sourceId: res.id, courseId: null });
      }
    }
  }

  // Files the user attached to this conversation.
  const { data: attachments } = await supabase
    .from("documents")
    .select("id, file_name, index_status, created_at")
    .eq("conversation_id", conversationId)
    .eq("scope", "chat")
    .order("created_at", { ascending: false });
  const readyAttachments = (attachments ?? []).filter((a) => a.index_status === "ready");

  // History before inserting the new question.
  const { data: history } = await supabase
    .from("ai_messages")
    .select("role, content, error")
    .eq("conversation_id", conversationId)
    .order("created_at", { ascending: false })
    .limit(10);

  await admin.from("ai_messages").insert({ conversation_id: conversationId, user_id: user.id, role: "user", content: body.message });

  const encoder = new TextEncoder();
  const started = Date.now();

  const stream = new ReadableStream<Uint8Array>({
    async start(controller) {
      let open = true;
      const send = (e: ChatEvent) => {
        if (!open) return;
        try {
          controller.enqueue(encoder.encode(`${JSON.stringify(e)}\n`));
        } catch {
          open = false; // the client disconnected; keep going so the answer is still saved
        }
      };
      if (createdTitle) send({ type: "conversation", id: conversationId!, title: createdTitle });

      // ---- Retrieval -------------------------------------------------------
      const scopeIds = scopedDocs.map((d) => d.documentId);
      const documentIds = scopeIds.length ? [...scopeIds, ...readyAttachments.map((a) => a.id)] : null;
      const { sources: found } = await retrieve(supabase, {
        query: body.message,
        courseId: body.courseId,
        conversationId,
        documentIds,
        count: 14,
      });

      // Make sure explicitly targeted files are represented even when the
      // question itself ("summarize this file") matches little text.
      const focus: Parameters<typeof leadingChunks>[0] = [];
      const latest = readyAttachments[0];
      if (latest && !found.some((s) => s.sourceType === "chat")) {
        focus.push({ documentId: latest.id, title: latest.file_name, sourceType: "chat", sourceId: conversationId!, courseId: null });
      }
      if (scopedDocs.length && FOCUS_MODES.has(body.mode) && !found.some((s) => scopeIds.includes(s.documentId))) focus.push(...scopedDocs);
      const leadRows = await leadingChunks(focus, 5);
      const sources: RetrievedSource[] = leadRows.length
        ? toSources(
            [
              ...leadRows,
              ...found.map((s) => ({ document_id: s.documentId, page_number: s.page, content: s.excerpt, source_type: s.sourceType, source_id: s.sourceId, source_title: s.title, course_id: s.courseId })),
            ],
            10,
          )
        : found;

      const stored: StoredSource[] = sources.map((s) => ({ ...s, excerpt: s.excerpt.slice(0, 600) }));
      send({ type: "sources", sources: stored });

      // ---- Retrieval-only mode (no LLM configured) ------------------------
      if (!llm.configured) {
        const { data: msg } = await admin
          .from("ai_messages")
          .insert({ conversation_id: conversationId!, user_id: user.id, role: "assistant", content: "", sources: stored, grounded: sources.length > 0, provider: "none", error: "not_configured" })
          .select("id")
          .single();
        await admin.from("ai_conversations").update({ updated_at: new Date().toISOString() }).eq("id", conversationId!);
        send({ type: "done", messageId: msg?.id ?? null, grounded: sources.length > 0, refused: false, truncated: false, retrievalOnly: true });
        if (open) controller.close();
        return;
      }

      // ---- Generation ------------------------------------------------------
      const turns: ChatTurn[] = [];
      for (const m of [...(history ?? [])].reverse()) {
        if (!m.content || m.error) continue;
        const role = m.role === "assistant" ? "assistant" : "user";
        const content = m.content.slice(0, 3000);
        const last = turns[turns.length - 1];
        if (last && last.role === role) last.content += `\n\n${content}`;
        else turns.push({ role, content });
      }
      while (turns.length && turns[0].role !== "user") turns.shift();
      const question = buildUserTurn({ question: body.message, mode: body.mode, sources, scopeNote });
      if (turns.length && turns[turns.length - 1].role === "user") turns.pop();
      turns.push({ role: "user", content: question });

      let text = "";
      let error: string | null = null;
      let result: Awaited<ReturnType<typeof streamCompletion>> | null = null;
      try {
        result = await streamCompletion({
          system: SYSTEM_PROMPT,
          turns,
          signal: request.signal,
          onText: (d) => {
            text += d;
            send({ type: "delta", text: d });
          },
        });
        text = result.text || text;
        if (result.refused) error = "refused";
      } catch (err) {
        error = request.signal.aborted ? "aborted" : err instanceof LlmError ? err.code : "failed";
        if (!(err instanceof LlmError) && !request.signal.aborted) console.error("[ai/chat]", err);
      }

      const finalText = error === "refused" ? "" : stripUnknownCitations(text, sources.length);
      const cited = new Set(citedNumbers(finalText));
      for (const q of parseQuiz(finalText).quiz?.questions ?? []) if (q.source && q.source <= sources.length) cited.add(q.source);
      const grounded = sources.length > 0 && [...cited].some((n) => n <= sources.length);
      const { data: msg } = await admin
        .from("ai_messages")
        .insert({
          conversation_id: conversationId!,
          user_id: user.id,
          role: "assistant",
          content: finalText,
          sources: stored.map((s) => ({ ...s, cited: cited.has(s.n) })),
          grounded,
          provider: result?.provider ?? llm.provider,
          model: result?.model ?? llm.model,
          input_tokens: result?.inputTokens ?? null,
          output_tokens: result?.outputTokens ?? null,
          latency_ms: Date.now() - started,
          error,
        })
        .select("id")
        .single();
      await admin.from("ai_conversations").update({ updated_at: new Date().toISOString(), mode: body.mode }).eq("id", conversationId!);

      if (error && error !== "refused" && error !== "aborted") send({ type: "error", code: error });
      send({ type: "done", messageId: msg?.id ?? null, grounded, refused: error === "refused", truncated: Boolean(result?.truncated), retrievalOnly: false });
      if (open) controller.close();
    },
  });

  return new Response(stream, {
    headers: { "Content-Type": "application/x-ndjson; charset=utf-8", "Cache-Control": "no-store", "X-Content-Type-Options": "nosniff" },
  });
}
