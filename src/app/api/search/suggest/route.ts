import { NextResponse, type NextRequest } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { getI18n } from "@/lib/i18n/server";
import { pick } from "@/lib/i18n";

export async function GET(request: NextRequest) {
  const q = (request.nextUrl.searchParams.get("q") ?? "").trim().slice(0, 120);
  if (q.length < 2) return NextResponse.json({ items: [] });

  const { locale, t } = await getI18n();
  const supabase = await createClient();
  const [resources, courses] = await Promise.all([
    supabase.rpc("search_resources", { q, p_limit: 5, p_match: "and" }),
    supabase.rpc("search_courses", { q, p_limit: 4 }),
  ]);

  const items = [
    ...(resources.data ?? []).map((r) => ({
      type: "resource" as const,
      id: r.id,
      title: locale === "en" && r.title_en ? r.title_en : r.title,
      meta: [t.enums.resourceKinds[r.kind], (r.authors ?? []).slice(0, 2).join("، "), r.publication_year].filter(Boolean).join(" · "),
    })),
    ...(courses.data ?? []).map((c) => ({
      type: "course" as const,
      id: c.id,
      title: pick(locale, c.name_ar, c.name_en),
      meta: [c.code, t.enums.years[c.academic_year]].filter(Boolean).join(" · "),
    })),
  ];
  return NextResponse.json({ items }, { headers: { "Cache-Control": "private, max-age=30" } });
}
