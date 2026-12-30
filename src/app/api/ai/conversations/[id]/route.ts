import { NextResponse } from "next/server";
import { z } from "zod";
import { getSessionUser } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";

export async function GET(_req: Request, ctx: RouteContext<"/api/ai/conversations/[id]">) {
  const { id } = await ctx.params;
  if (!z.string().uuid().safeParse(id).success) return NextResponse.json({ error: "not_found" }, { status: 404 });
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  const supabase = await createClient();
  const { data: conversation } = await supabase.from("ai_conversations").select("id, title, mode, course_id, updated_at").eq("id", id).maybeSingle();
  if (!conversation) return NextResponse.json({ error: "not_found" }, { status: 404 });
  const [{ data: messages }, { data: attachments }] = await Promise.all([
    supabase.from("ai_messages").select("id, role, content, sources, grounded, error, created_at").eq("conversation_id", id).order("created_at").limit(200),
    supabase.from("documents").select("id, file_name, index_status, size_bytes").eq("conversation_id", id).order("created_at"),
  ]);
  return NextResponse.json({ conversation, messages: messages ?? [], attachments: attachments ?? [] });
}

/** Deletes a conversation, its messages and the files uploaded into it. */
export async function DELETE(_req: Request, ctx: RouteContext<"/api/ai/conversations/[id]">) {
  const { id } = await ctx.params;
  if (!z.string().uuid().safeParse(id).success) return NextResponse.json({ error: "not_found" }, { status: 404 });
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  const supabase = await createClient();
  const { data: conversation } = await supabase.from("ai_conversations").select("id").eq("id", id).maybeSingle();
  if (!conversation) return NextResponse.json({ error: "not_found" }, { status: 404 });

  const admin = createAdminClient();
  const { data: docs } = await admin.from("documents").select("bucket, storage_path").eq("conversation_id", id);
  const paths = (docs ?? []).filter((d) => d.bucket === "chat-uploads").map((d) => d.storage_path);
  if (paths.length) await admin.storage.from("chat-uploads").remove(paths);
  const { error } = await supabase.from("ai_conversations").delete().eq("id", id);
  if (error) return NextResponse.json({ error: "failed" }, { status: 500 });
  return NextResponse.json({ ok: true });
}
