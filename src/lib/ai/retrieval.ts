import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/lib/database.types";
import { createAdminClient } from "@/lib/supabase/admin";
import { embedQuery } from "./embeddings";
import type { RetrievedSource } from "./prompts";

type Client = SupabaseClient<Database>;

const EXCERPT_MAX = 1500;

/**
 * Hybrid retrieval over the faculty library (keyword + vector, fused in SQL by
 * `match_chunks`). Runs with the *user's* client so `readable_documents`
 * enforces exactly what this user may read: approved library resources,
 * course materials visible to them, and their own chat uploads.
 */
export async function retrieve(
  supabase: Client,
  opts: { query: string; courseId?: string | null; conversationId?: string | null; documentIds?: string[] | null; count?: number },
): Promise<{ sources: RetrievedSource[]; semantic: boolean }> {
  const embedding = await embedQuery(opts.query);
  const { data, error } = await supabase.rpc("match_chunks", {
    query_text: opts.query,
    query_embedding: embedding ?? undefined,
    match_count: Math.min(opts.count ?? 12, 20),
    p_course_id: opts.courseId ?? undefined,
    p_conversation_id: opts.conversationId ?? undefined,
    p_document_ids: opts.documentIds?.length ? opts.documentIds : undefined,
  });
  if (error) {
    console.error("[retrieval] match_chunks failed", error.message);
    return { sources: [], semantic: false };
  }
  return { sources: toSources(data ?? [], 8), semantic: Boolean(embedding) };
}

type ChunkRow = {
  document_id: string;
  page_number: number | null;
  content: string;
  source_type: string;
  source_id: string;
  source_title: string;
  course_id: string | null;
};

/** Merges neighbouring chunks of the same page and numbers the sources 1..n. */
export function toSources(rows: ChunkRow[], max: number, startAt = 1): RetrievedSource[] {
  const byKey = new Map<string, RetrievedSource>();
  for (const r of rows) {
    const key = `${r.document_id}:${r.page_number ?? 0}`;
    const existing = byKey.get(key);
    if (existing) {
      if (existing.excerpt.length < EXCERPT_MAX && !existing.excerpt.includes(r.content.slice(0, 80))) {
        existing.excerpt = `${existing.excerpt}\n…\n${r.content}`.slice(0, EXCERPT_MAX);
      }
      continue;
    }
    if (byKey.size >= max) continue;
    byKey.set(key, {
      n: 0,
      documentId: r.document_id,
      page: r.page_number,
      title: r.source_title,
      sourceType: (["resource", "material", "chat"].includes(r.source_type) ? r.source_type : "resource") as RetrievedSource["sourceType"],
      sourceId: r.source_id,
      courseId: r.course_id,
      excerpt: r.content.slice(0, EXCERPT_MAX),
    });
  }
  return [...byKey.values()].map((s, i) => ({ ...s, n: startAt + i }));
}

/**
 * The opening chunks of specific documents, for requests such as "summarize
 * this file" where keyword/semantic matching of the question says little.
 * Callers must have verified read access (document_access) first.
 */
export async function leadingChunks(
  docs: { documentId: string; title: string; sourceType: RetrievedSource["sourceType"]; sourceId: string; courseId: string | null }[],
  perDocument = 6,
): Promise<ChunkRow[]> {
  if (!docs.length) return [];
  const admin = createAdminClient();
  const rows: ChunkRow[] = [];
  for (const d of docs) {
    const { data } = await admin
      .from("document_chunks")
      .select("page_number, content")
      .eq("document_id", d.documentId)
      .order("chunk_index")
      .limit(perDocument);
    for (const c of data ?? []) {
      rows.push({ document_id: d.documentId, page_number: c.page_number, content: c.content, source_type: d.sourceType, source_id: d.sourceId, source_title: d.title, course_id: d.courseId });
    }
  }
  return rows;
}
