import { NextResponse, after, type NextRequest } from "next/server";
import { z } from "zod";
import { getSessionUser } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { indexDocument } from "@/lib/documents/indexer";
import { logAudit } from "@/lib/audit";

export const maxDuration = 300;

/** Re-run text extraction/indexing (document owner or librarian/admin). */
export async function POST(_request: NextRequest, ctx: RouteContext<"/api/documents/[id]/reindex">) {
  const { id } = await ctx.params;
  if (!z.string().uuid().safeParse(id).success) return NextResponse.json({ error: "not_found" }, { status: 404 });
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  const supabase = await createClient();
  const { data: doc } = await supabase.from("documents").select("id, owner_id").eq("id", id).maybeSingle();
  if (!doc || !(user.isEditor || doc.owner_id === user.id)) return NextResponse.json({ error: "forbidden" }, { status: 403 });
  await logAudit({ actorId: user.id, action: "document.reindex", entityType: "document", entityId: id });
  after(async () => {
    await indexDocument(id);
  });
  return NextResponse.json({ ok: true }, { status: 202 });
}
