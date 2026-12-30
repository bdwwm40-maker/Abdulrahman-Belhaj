import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { getSessionUser } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient, hasAdminClient } from "@/lib/supabase/admin";
import { logAudit } from "@/lib/audit";

/**
 * Serves a document after checking the caller's rights with the database's
 * `document_access` function (single source of truth for RLS-equivalent
 * rules). Files are streamed through the app from a 60-second signed URL, so
 * no reusable storage link is ever exposed. `?download=1` additionally
 * requires download permission (copyright / access level).
 */
export async function GET(request: NextRequest, ctx: RouteContext<"/api/documents/[id]/file">) {
  const { id } = await ctx.params;
  if (!z.string().uuid().safeParse(id).success) return new NextResponse("Not found", { status: 404 });
  const user = await getSessionUser();
  if (!user) return new NextResponse("Unauthorized", { status: 401 });
  if (!hasAdminClient()) return new NextResponse("Storage not configured", { status: 503 });

  const supabase = await createClient();
  const { data } = await supabase.rpc("document_access", { p_document_id: id });
  const access = data?.[0];
  if (!access?.can_read) return new NextResponse("Not found", { status: 404 });

  const wantsDownload = request.nextUrl.searchParams.get("download") === "1";
  if (wantsDownload && !access.can_download) return new NextResponse("Forbidden", { status: 403 });

  const admin = createAdminClient();
  const { data: signed, error } = await admin.storage.from(access.bucket).createSignedUrl(access.storage_path, 60);
  if (error || !signed) return new NextResponse("Unavailable", { status: 502 });

  const range = request.headers.get("range");
  const upstream = await fetch(signed.signedUrl, { headers: range ? { range } : undefined });
  if (!upstream.ok && upstream.status !== 206) return new NextResponse("Unavailable", { status: 502 });

  if (wantsDownload) {
    await logAudit({ actorId: user.id, action: "document.download", entityType: access.source_type, entityId: access.source_id, summary: access.file_name });
    if (access.source_type === "resource" || access.source_type === "material") {
      await admin.rpc("increment_download", { p_source_type: access.source_type, p_source_id: access.source_id });
    }
  }

  const headers = new Headers({
    "Content-Type": access.mime_type || "application/octet-stream",
    "Cache-Control": "private, no-store",
    "X-Content-Type-Options": "nosniff",
    "Content-Disposition": `${wantsDownload ? "attachment" : "inline"}; filename*=UTF-8''${encodeURIComponent(access.file_name)}`,
    "Accept-Ranges": "bytes",
  });
  for (const h of ["content-length", "content-range"]) {
    const v = upstream.headers.get(h);
    if (v) headers.set(h, v);
  }
  return new NextResponse(upstream.body, { status: upstream.status, headers });
}
