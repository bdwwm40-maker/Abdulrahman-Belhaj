import { NextResponse, type NextRequest } from "next/server";
import { randomUUID } from "node:crypto";
import { z } from "zod";
import { getSessionUser } from "@/lib/auth";
import { createAdminClient, hasAdminClient } from "@/lib/supabase/admin";
import { maxUploadBytes } from "@/lib/env";
import { UPLOAD_RULES, canUpload, type UploadPurpose } from "@/lib/documents/storage";
import { IMAGE_TYPES, extensionOf, kindFromName } from "@/lib/documents/validate";

const schema = z.object({
  purpose: z.enum(["library", "materials", "chat", "cover", "article"]),
  fileName: z.string().min(1).max(255),
  size: z.number().int().positive(),
});

/**
 * Issues a one-time signed upload URL so large files go straight from the
 * browser to private storage (not through the app server). The object is only
 * registered as a document after /api/documents validates its bytes.
 */
export async function POST(request: NextRequest) {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  if (!hasAdminClient()) return NextResponse.json({ error: "storage_not_configured" }, { status: 503 });

  const parsed = schema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "invalid_request" }, { status: 400 });
  const { purpose, fileName, size } = parsed.data;
  const rule = UPLOAD_RULES[purpose as UploadPurpose];

  if (!canUpload(user.role, purpose)) return NextResponse.json({ error: "forbidden" }, { status: 403 });
  if (size > rule.maxBytes(maxUploadBytes())) return NextResponse.json({ error: "too_large", maxBytes: rule.maxBytes(maxUploadBytes()) }, { status: 413 });

  const ext = extensionOf(fileName);
  if (rule.kind === "document" && !kindFromName(fileName)) return NextResponse.json({ error: "unsupported_type" }, { status: 415 });
  if (rule.kind === "image" && !IMAGE_TYPES[ext]) return NextResponse.json({ error: "unsupported_type" }, { status: 415 });

  const now = new Date();
  const path = `${user.id}/${now.getUTCFullYear()}/${randomUUID()}.${ext}`;
  const { data, error } = await createAdminClient().storage.from(rule.bucket).createSignedUploadUrl(path);
  if (error || !data) return NextResponse.json({ error: "sign_failed" }, { status: 500 });

  return NextResponse.json({ bucket: rule.bucket, path, token: data.token, signedUrl: data.signedUrl });
}
