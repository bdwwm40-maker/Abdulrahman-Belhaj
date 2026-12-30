/**
 * Re-runs text extraction/indexing for documents that are pending, failed or
 * stuck in "processing" (e.g. after a server restart), and optionally embeds
 * chunks that have no vector yet (after an embedding provider is configured).
 *
 *   npm run index:pending                 # pending + failed + stale processing
 *   npm run index:pending -- --all        # every document
 *   npm run index:pending -- --embed      # also embed chunks missing vectors
 */
import { createAdminClient } from "@/lib/supabase/admin";
import { indexDocument, embedDocumentChunks } from "@/lib/documents/indexer";
import { embeddingConfig } from "@/lib/env";

async function main() {
  const all = process.argv.includes("--all");
  const embed = process.argv.includes("--embed");
  const admin = createAdminClient();

  let query = admin.from("documents").select("id, file_name, index_status").order("created_at");
  if (!all) {
    const stale = new Date(Date.now() - 15 * 60_000).toISOString();
    query = query.or(`index_status.in.(pending,failed),and(index_status.eq.processing,created_at.lt.${stale})`);
  }
  const { data: docs, error } = await query;
  if (error) throw error;
  console.log(`Indexing ${docs.length} document(s)…`);
  for (const doc of docs) {
    try {
      const r = await indexDocument(doc.id);
      console.log(`  ✓ ${doc.file_name} → ${r.status} (${r.chunks} chunks)`);
    } catch (e) {
      console.error(`  ✗ ${doc.file_name}: ${e instanceof Error ? e.message : e}`);
    }
  }

  if (embed) {
    if (!embeddingConfig().configured) {
      console.log("Embedding provider not configured (EMBEDDING_PROVIDER); skipping --embed.");
      return;
    }
    const { data: missing } = await admin.from("document_chunks").select("document_id").is("embedding", null).limit(10000);
    const ids = [...new Set((missing ?? []).map((m) => m.document_id))];
    console.log(`Embedding chunks of ${ids.length} document(s)…`);
    for (const id of ids) {
      try {
        const ok = await embedDocumentChunks(id);
        console.log(ok ? `  ✓ ${id}: embedded` : `  ✗ ${id}: provider returned no vectors`);
      } catch (e) {
        console.error(`  ✗ ${id}: ${e instanceof Error ? e.message : e}`);
      }
    }
  }
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
