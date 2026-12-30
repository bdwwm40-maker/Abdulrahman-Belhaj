import type { Metadata } from "next";
import Link from "next/link";
import { BookOpen, FileSearch, GraduationCap, Lock, LogIn, Newspaper, Search, SearchX } from "lucide-react";
import { getI18n } from "@/lib/i18n/server";
import { fmt } from "@/lib/i18n";
import { createClient } from "@/lib/supabase/server";
import { getSessionUser } from "@/lib/auth";
import { byId, getCategories, getDepartments } from "@/lib/data";
import { cn, formatNumber, intParam, param } from "@/lib/utils";
import { Alert, Badge, EmptyState, PageHero } from "@/components/ui/misc";
import { SearchBar } from "@/components/library/search-bar";
import { ArticleCard, CourseCard, ResourceRow } from "@/components/library/cards";
import { Snippet } from "@/components/library/snippet";
import { Pagination } from "@/components/ui/pagination";
import { LinkButton } from "@/components/ui/button";

const PAGE_SIZE = 20;
const TABS = ["resources", "courses", "fulltext", "articles"] as const;
type Tab = (typeof TABS)[number];

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getI18n();
  return { title: t.search.title };
}

export default async function SearchPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const sp = await searchParams;
  const { t, locale } = await getI18n();
  const user = await getSessionUser();
  const q = param(sp, "q")?.slice(0, 200);
  const tabParam = param(sp, "tab") as Tab | undefined;
  const tab: Tab = tabParam && TABS.includes(tabParam) ? tabParam : "resources";
  const page = Math.max(1, intParam(sp, "page") ?? 1);
  const offset = (page - 1) * PAGE_SIZE;

  const supabase = await createClient();
  const lim = (x: Tab) => (x === tab ? PAGE_SIZE : 1);
  const off = (x: Tab) => (x === tab ? offset : 0);

  const run = async () => {
    if (!q) return null;
    const exec = (match: "and" | "or") =>
      Promise.all([
        supabase.rpc("search_resources", { q, p_limit: lim("resources"), p_offset: off("resources"), p_match: match }),
        supabase.rpc("search_courses", { q, p_limit: lim("courses"), p_offset: off("courses") }),
        user ? supabase.rpc("search_fulltext", { q, p_limit: lim("fulltext"), p_offset: off("fulltext") }) : Promise.resolve({ data: [] as never[] }),
        supabase.rpc("search_articles", { q, p_limit: lim("articles"), p_offset: off("articles") }),
      ]);
    const [all, c, f, a] = await exec("and");
    // No resource matched every word: fall back to resources matching any word.
    const fb = tab === "resources" && page === 1 && !all.data?.length ? await supabase.rpc("search_resources", { q, p_limit: PAGE_SIZE, p_match: "or" }) : null;
    const partial = Boolean(fb?.data?.length);
    const r = partial && fb ? fb : all;
    return { r: r.data ?? [], c: c.data ?? [], f: f.data ?? [], a: a.data ?? [], partial };
  };
  const [results, categories, departments] = await Promise.all([run(), getCategories(), getDepartments()]);
  const partial = results?.partial ?? false;
  const categoryMap = byId(categories);
  const deptMap = byId(departments);

  const counts: Record<Tab, number> = {
    resources: Number(results?.r[0]?.total_count ?? 0),
    courses: Number(results?.c[0]?.total_count ?? 0),
    fulltext: Number(results?.f[0]?.total_count ?? 0),
    articles: Number(results?.a[0]?.total_count ?? 0),
  };
  const icons = { resources: BookOpen, courses: GraduationCap, fulltext: FileSearch, articles: Newspaper };
  const tabHref = (x: Tab) => `/search?${new URLSearchParams({ q: q ?? "", tab: x }).toString()}`;
  // When this tab is empty, point to the tabs that did find something.
  const elsewhere = TABS.filter((x) => x !== tab && counts[x] > 0 && (x !== "fulltext" || user));
  const noResults = (text?: string) => (
    <EmptyState
      icon={SearchX}
      title={t.common.noResults}
      text={elsewhere.length ? t.search.foundElsewhere : text}
      action={
        elsewhere.length ? (
          <div className="flex flex-wrap justify-center gap-2">
            {elsewhere.map((x) => (
              <LinkButton key={x} href={tabHref(x)} variant="outline" size="sm">
                {t.search.tabs[x]} ({formatNumber(counts[x], locale)})
              </LinkButton>
            ))}
          </div>
        ) : undefined
      }
    />
  );

  return (
    <>
      <PageHero icon={Search} title={t.search.title} subtitle={t.search.subtitle}>
        <SearchBar action="/search" defaultValue={q ?? ""} size="hero" hidden={{ tab }} className="max-w-3xl" autoFocus={!q} />
      </PageHero>
      <div className="container-page py-10">
        {!q ? (
          <EmptyState icon={Search} title={t.search.enterQuery} text={t.search.subtitle} />
        ) : (
          <>
            <div className="scrollbar-thin -mx-1 mb-6 flex gap-2 overflow-x-auto border-b border-navy-100 px-1" role="tablist">
              {TABS.map((x) => {
                const Icon = icons[x];
                const active = x === tab;
                return (
                  <Link
                    key={x}
                    href={tabHref(x)}
                    role="tab"
                    aria-selected={active}
                    className={cn(
                      "-mb-px inline-flex shrink-0 items-center gap-2 border-b-2 px-4 py-3 text-sm font-bold transition",
                      active ? "border-brand-500 text-brand-700" : "border-transparent text-navy-500 hover:text-navy-800",
                    )}
                  >
                    <Icon className="h-4 w-4" aria-hidden />
                    {t.search.tabs[x]}
                    <span className={cn("rounded-full px-2 py-0.5 text-xs tabular-nums", active ? "bg-brand-50 text-brand-700" : "bg-navy-50 text-navy-500")}>
                      {x === "fulltext" && !user ? <Lock className="h-3 w-3" aria-hidden /> : formatNumber(counts[x], locale)}
                    </span>
                  </Link>
                );
              })}
            </div>

            <p className="mb-5 text-sm font-bold text-navy-600">{fmt(t.search.resultsFor, { q })}</p>

            {tab === "resources" ? (
              <>
                {partial ? <Alert tone="amber" className="mb-5">{t.library.partialMatches}</Alert> : null}
                {results!.r.length ? (
                  <div className="grid gap-3 lg:grid-cols-2">
                    {results!.r.map((r) => (
                      <ResourceRow key={r.id} resource={r} category={categoryMap.get(r.category_id ?? "")} t={t} locale={locale}
                        snippet={r.description ? <Snippet content={r.description} query={q} maxLen={180} className="mt-2 line-clamp-2" /> : undefined} />
                    ))}
                  </div>
                ) : (
                  noResults()
                )}
              </>
            ) : null}

            {tab === "courses" ? (
              results!.c.length ? (
                <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                  {results!.c.map((c) => (
                    <CourseCard key={c.id} course={c} department={deptMap.get(c.department_id)} t={t} locale={locale} />
                  ))}
                </div>
              ) : (
                noResults()
              )
            ) : null}

            {tab === "fulltext" ? (
              !user ? (
                <EmptyState
                  icon={Lock}
                  title={t.common.signInToContinue}
                  text={t.search.signInForFulltext}
                  action={<LinkButton href={`/login?next=${encodeURIComponent(tabHref("fulltext"))}`}><LogIn className="h-4 w-4 rtl:-scale-x-100" aria-hidden />{t.nav.login}</LinkButton>}
                />
              ) : results!.f.length ? (
                <>
                  <p className="mb-4 text-sm text-navy-500">{t.search.fulltextHint}</p>
                  <div className="space-y-3">
                    {results!.f.map((hit) => (
                      <Link
                        key={hit.document_id}
                        href={`/read/${hit.document_id}?page=${hit.page_number ?? 1}&q=${encodeURIComponent(q)}`}
                        className="card card-hover block p-5"
                      >
                        <div className="flex flex-wrap items-center gap-2">
                          <Badge tone={hit.source_type === "resource" ? "brand" : "teal"}>
                            {hit.source_type === "resource" ? t.search.tabs.resources : t.curricula.materials}
                          </Badge>
                          <p className="font-bold text-navy-900">{hit.source_title}</p>
                          {hit.page_number ? <Badge tone="gray">{fmt(t.search.onPage, { n: hit.page_number })}</Badge> : null}
                          <span className="text-xs font-semibold text-navy-400">{fmt(t.search.matchesInDoc, { n: hit.hits })}</span>
                        </div>
                        <Snippet content={hit.content} query={q} className="mt-2" />
                      </Link>
                    ))}
                  </div>
                </>
              ) : (
                noResults(t.search.fulltextHint)
              )
            ) : null}

            {tab === "articles" ? (
              results!.a.length ? (
                <div className="grid gap-5 md:grid-cols-2 lg:grid-cols-3">
                  {results!.a.map((a) => (
                    <ArticleCard key={a.id} article={a} t={t} locale={locale} />
                  ))}
                </div>
              ) : (
                noResults()
              )
            ) : null}

            <Pagination page={page} pageSize={PAGE_SIZE} total={partial ? 0 : counts[tab]} basePath="/search" params={sp} labels={{ previous: t.common.previous, next: t.common.next, of: t.common.of }} />
          </>
        )}
      </div>
    </>
  );
}
