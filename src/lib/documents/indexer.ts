import "server-only";
import { createAdminClient } from "@/lib/supabase/admin";
import { embedTexts, toPgVector } from "@/lib/ai/embeddings";
import { embeddingConfig } from "@/lib/env";
import { extractDocument } from "./extract";
import { chunkPages } from "./chunk";
import { sniffDocument } from "./validate";

const INSERT_BATCH = 200;
const EMBED_BATCH = 64;

/**
 * Extract → chunk → (embed) → store. Idempotent: re-indexing replaces the
 * document's chunks. Runs with the service role after the upload has been
 * authorized and validated by the API route.
 */
export async function indexDocument(documentId: string): Promise<{ status: string; chunks: number }> {
  const admin = createAdminClient();
  const { data: doc, error } = await admin.from("documents").select("*").eq("id", documentId).maybeSingle();
  if (error || !doc) throw new Error(`document ${documentId} not found`);

  await admin.from("documents").update({ index_status: "processing", index_error: null }).eq("id", documentId);

  try {
    const { data: blob, error: dlErr } = await admin.storage.from(doc.bucket).download(doc.storage_path);
    if (dlErr || !blob) throw new Error(`download failed: ${dlErr?.message ?? "no data"}`);
    const bytes = new Uint8Array(await blob.arrayBuffer());
    const kind = sniffDocument(bytes);
    if (!kind) throw new Error("unsupported file type");

    const { pages, pageCount } = await extractDocument(bytes, kind);
    const chunks = chunkPages(pages);

    await admin.from("document_chunks").delete().eq("document_id", documentId);

    if (chunks.length === 0) {
      // Typically a scanned PDF (images only): needs OCR before it can be searched.
      await admin
        .from("documents")
        .update({ index_status: "unsupported", page_count: pageCount, chunk_count: 0, embedded: false, indexed_at: new Date().toISOString(), index_error: "no extractable text (scanned document?)" })
        .eq("id", documentId);
      return { status: "unsupported", chunks: 0 };
    }

    for (let i = 0; i < chunks.length; i += INSERT_BATCH) {
      const batch = chunks.slice(i, i + INSERT_BATCH).map((c) => ({
        document_id: documentId,
        chunk_index: c.index,
        page_number: c.page,
        content: c.content,
      }));
      const { error: insErr } = await admin.from("document_chunks").insert(batch);
      if (insErr) throw new Error(`chunk insert failed: ${insErr.message}`);
    }

    let embedded = false;
    if (embeddingConfig().configured) {
      embedded = await embedDocumentChunks(documentId).catch((err) => {
        console.error("[indexer] embeddings failed; keyword search still works", err);
        return false;
      });
    }

    await admin
      .from("documents")
      .update({ index_status: "ready", page_count: pageCount, chunk_count: chunks.length, embedded, indexed_at: new Date().toISOString(), index_error: null })
      .eq("id", documentId);
    return { status: "ready", chunks: chunks.length };
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    console.error("[indexer] failed", documentId, message);
    await admin.from("documents").update({ index_status: "failed", index_error: message.slice(0, 500) }).eq("id", documentId);
    return { status: "failed", chunks: 0 };
  }
}

/** Embed every chunk of a document that has no embedding yet. */
export async function embedDocumentChunks(documentId: string): Promise<boolean> {
  const admin = createAdminClient();
  const dims = embeddingConfig().dimensions;
  for (;;) {
    const { data: rows, error } = await admin
      .from("document_chunks")
      .select("id, content")
      .eq("document_id", documentId)
      .is("embedding", null)
      .order("chunk_index")
      .limit(EMBED_BATCH);
    if (error) throw error;
    if (!rows?.length) break;
    const vectors = await embedTexts(rows.map((r) => r.content), "document");
    if (!vectors) return false;
    for (let i = 0; i < rows.length; i++) {
      const v = vectors[i];
      if (!v || v.length !== dims) throw new Error(`embedding dimension mismatch (got ${v?.length}, expected ${dims})`);
      const { error: upErr } = await admin.from("document_chunks").update({ embedding: toPgVector(v) }).eq("id", rows[i].id);
      if (upErr) throw upErr;
    }
  }
  await admin.from("documents").update({ embedded: true }).eq("id", documentId);
  return true;
}
