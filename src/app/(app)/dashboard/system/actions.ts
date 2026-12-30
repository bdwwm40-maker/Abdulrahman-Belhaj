"use server";

import { after } from "next/server";
import { requireRole } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient, hasAdminClient } from "@/lib/supabase/admin";
import { embeddingConfig } from "@/lib/env";
import { embedDocumentChunks, indexDocument } from "@/lib/documents/indexer";
import { logAudit } from "@/lib/audit";
import { ActionError, bool, check, int, runAction } from "@/lib/actions";

const PATH = "/dashboard/system";

export async function saveSettings(formData: FormData) {
  const admin = await requireRole(["admin"]);
  await runAction(PATH, async () => {
    const supabase = await createClient();
    const limit = int(formData, "ai_daily_question_limit", 0, 10000) ?? 0;
    // Admin-only by RLS; the audit trigger records each change.
    const { error } = await supabase.from("app_settings").upsert([
      { key: "require_professor_approval", value: bool(formData, "require_professor_approval"), updated_by: admin.id },
      { key: "ai_daily_question_limit", value: limit, updated_by: admin.id },
    ]);
    check(error);
    return { ok: "saved" };
  });
}

/** Re-index pending / failed / stuck documents in the background (max 50 per run). */
export async function reindexStuck() {
  const admin = await requireRole(["admin"]);
  await runAction(PATH, async () => {
    if (!hasAdminClient()) throw new ActionError("failed");
    const service = createAdminClient();
    const stale = new Date(Date.now() - 15 * 60_000).toISOString();
    const { data, error } = await service
      .from("documents")
      .select("id")
      .neq("scope", "chat")
      .or(`index_status.in.(pending,failed),and(index_status.eq.processing,created_at.lt.${stale})`)
      .order("created_at")
      .limit(50);
    check(error);
    const ids = (data ?? []).map((d) => d.id);
    await logAudit({ actorId: admin.id, action: "document.reindex_batch", entityType: "documents", summary: `${ids.length} document(s)` });
    after(async () => {
      for (const id of ids) {
        await indexDocument(id).catch((e) => console.error("[reindex]", id, e));
      }
    });
    return { ok: "reindex_started" };
  });
}

/** Embeds chunks that have no vector yet (after an embedding provider is configured). */
export async function embedMissing() {
  const admin = await requireRole(["admin"]);
  await runAction(PATH, async () => {
    if (!hasAdminClient() || !embeddingConfig().configured) throw new ActionError("failed");
    const service = createAdminClient();
    const { data, error } = await service.from("document_chunks").select("document_id").is("embedding", null).limit(5000);
    check(error);
    const ids = [...new Set((data ?? []).map((d) => d.document_id))].slice(0, 100);
    await logAudit({ actorId: admin.id, action: "document.embed_batch", entityType: "documents", summary: `${ids.length} document(s)` });
    after(async () => {
      for (const id of ids) {
        await embedDocumentChunks(id).catch((e) => console.error("[embed]", id, e));
      }
    });
    return { ok: "reindex_started" };
  });
}
