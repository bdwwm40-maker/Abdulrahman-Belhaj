import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { getSessionUser } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { buildSnippet } from "@/lib/search/highlight";

/** Search inside one document; returns pages with highlighted snippets. */
export async function GET(request: NextRequest, ctx: RouteContext<"/api/documents/[id]/search">) {
  const { id } = await ctx.params;
  const q = (request.nextUrl.searchParams.get("q") ?? "").trim().slice(0, 200);
  if (!z.string().uuid().safeParse(id).success || q.length < 2) return NextResponse.json({ results: [] });
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: "unauthorized" }, { status: 401 });

  const supabase = await createClient();
  const { data, error } = await supabase.rpc("search_document_pages", { p_document_id: id, q, p_limit: 100 });
  if (error) return NextResponse.json({ error: "search_failed" }, { status: 500 });

  const byPage = new Map<number, { page: number; hits: number; snippet: ReturnType<typeof buildSnippet> }>();
  for (const row of data ?? []) {
    const page = row.page_number ?? 1;
    const existing = byPage.get(page);
    if (existing) existing.hits += 1;
    else byPage.set(page, { page, hits: 1, snippet: buildSnippet(row.content, q, 180) });
  }
  return NextResponse.json({ results: [...byPage.values()].sort((a, b) => a.page - b.page) });
}
