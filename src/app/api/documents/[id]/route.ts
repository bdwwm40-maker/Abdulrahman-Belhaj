import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { getSessionUser } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";

/** Index status of a document the caller can read (used to poll after upload). */
export async function GET(_request: NextRequest, ctx: RouteContext<"/api/documents/[id]">) {
  const { id } = await ctx.params;
  if (!z.string().uuid().safeParse(id).success) return NextResponse.json({ error: "not_found" }, { status: 404 });
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  const supabase = await createClient();
  // Owners/editors can read the row directly; others go through document_access.
  const { data: own } = await supabase.from("documents").select("id, file_name, index_status, index_error, page_count, chunk_count, embedded").eq("id", id).maybeSingle();
  if (own) return NextResponse.json({ document: own }, { headers: { "Cache-Control": "no-store" } });
  const { data } = await supabase.rpc("document_access", { p_document_id: id });
  const a = data?.[0];
  if (!a) return NextResponse.json({ error: "not_found" }, { status: 404 });
  return NextResponse.json({ document: { id, file_name: a.file_name, index_status: a.index_status, page_count: a.page_count } }, { headers: { "Cache-Control": "no-store" } });
}

/** Delete a chat attachment (owners only; library/course files are removed with their resource). */
export async function DELETE(_request: NextRequest, ctx: RouteContext<"/api/documents/[id]">) {
  const { id } = await ctx.params;
  const user = await getSessionUser();
  if (!user || !z.string().uuid().safeParse(id).success) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  const supabase = await createClient();
  const { data: doc } = await supabase.from("documents").select("id, scope, owner_id, bucket, storage_path").eq("id", id).maybeSingle();
  if (!doc || doc.scope !== "chat" || doc.owner_id !== user.id) return NextResponse.json({ error: "forbidden" }, { status: 403 });
  const { createAdminClient } = await import("@/lib/supabase/admin");
  const admin = createAdminClient();
  await admin.storage.from(doc.bucket).remove([doc.storage_path]);
  await admin.from("documents").delete().eq("id", id);
  return NextResponse.json({ ok: true });
}
