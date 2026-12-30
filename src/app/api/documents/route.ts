import { NextResponse, after, type NextRequest } from "next/server";
import { createHash } from "node:crypto";
import { z } from "zod";
import { getSessionUser } from "@/lib/auth";
import { createAdminClient, hasAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";
import { maxUploadBytes } from "@/lib/env";
import { UPLOAD_RULES, canUpload, ownsPath, purposeForBucket } from "@/lib/documents/storage";
import { sanitizeFileName, validateDocument } from "@/lib/documents/validate";
import { indexDocument } from "@/lib/documents/indexer";
import { logAudit } from "@/lib/audit";

export const maxDuration = 300;

const schema = z.object({
  bucket: z.enum(["library", "materials", "chat-uploads"]),
  path: z.string().min(3).max(400),
  fileName: z.string().min(1).max(255),
  conversationId: z.string().uuid().optional(),
});

/** Register an uploaded object as a document after validating its real bytes. */
export async function POST(request: NextRequest) {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  if (!hasAdminClient()) return NextResponse.json({ error: "storage_not_configured" }, { status: 503 });

  const parsed = schema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "invalid_request" }, { status: 400 });
  const { bucket, path, conversationId } = parsed.data;
  const fileName = sanitizeFileName(parsed.data.fileName);
  const purpose = purposeForBucket(bucket)!;
  const rule = UPLOAD_RULES[purpose];

  if (!canUpload(user.role, purpose) || !ownsPath(user.id, path)) {
    return NextResponse.json({ error: "forbidden" }, { status: 403 });
  }
  if (purpose === "chat") {
    if (!conversationId) return NextResponse.json({ error: "conversation_required" }, { status: 400 });
    const supabase = await createClient();
    const { data: conv } = await supabase.from("ai_conversations").select("id").eq("id", conversationId).maybeSingle();
    if (!conv) return NextResponse.json({ error: "forbidden" }, { status: 403 });
  }

  const admin = createAdminClient();
  const { data: blob, error: dlErr } = await admin.storage.from(bucket).download(path);
  if (dlErr || !blob) return NextResponse.json({ error: "not_found" }, { status: 404 });
  const bytes = new Uint8Array(await blob.arrayBuffer());

  const check = validateDocument(bytes, fileName, rule.maxBytes(maxUploadBytes()));
  if (!check.ok) {
    await admin.storage.from(bucket).remove([path]);
    await logAudit({ actorId: user.id, action: "document.rejected", entityType: "document", summary: fileName, metadata: { reason: check.reason, bucket } });
    return NextResponse.json({ error: `invalid_file_${check.reason}` }, { status: 422 });
  }

  const sha256 = createHash("sha256").update(bytes).digest("hex");
  const { data: doc, error } = await admin
    .from("documents")
    .insert({
      bucket,
      storage_path: path,
      file_name: fileName,
      mime_type: check.mime,
      file_ext: check.kind,
      size_bytes: bytes.length,
      sha256,
      scope: rule.scope!,
      owner_id: user.id,
      conversation_id: purpose === "chat" ? conversationId! : null,
      index_status: "pending",
    })
    .select("id, file_name, size_bytes, file_ext, index_status")
    .single();
  if (error || !doc) return NextResponse.json({ error: "db_error" }, { status: 500 });

  await logAudit({ actorId: user.id, action: "document.upload", entityType: "document", entityId: doc.id, summary: fileName, metadata: { bucket, size: bytes.length, kind: check.kind } });

  // Text extraction + indexing continues after the response is sent.
  after(async () => {
    await indexDocument(doc.id);
  });

  return NextResponse.json({ document: doc }, { status: 201 });
}
