import type { Metadata } from "next";
import Link from "next/link";
import { Newspaper, PenLine, SearchX } from "lucide-react";
import { getI18n } from "@/lib/i18n/server";
import { createClient } from "@/lib/supabase/server";
import { ARTICLE_CATEGORIES, type Enums } from "@/lib/data";
import { cn, intParam, param } from "@/lib/utils";
import { EmptyState, PageHero } from "@/components/ui/misc";
import { ArticleCard } from "@/components/library/cards";
import { Pagination } from "@/components/ui/pagination";
import { SearchBar } from "@/components/library/search-bar";
import { LinkButton } from "@/components/ui/button";

const PAGE_SIZE = 12;

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getI18n();
  return { title: t.articles.title, description: t.articles.subtitle };
}

export default async function ArticlesPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const sp = await searchParams;
  const { t, locale } = await getI18n();
  const q = param(sp, "q");
  const catParam = param(sp, "category") as Enums<"article_category"> | undefined;
  const category = catParam && ARTICLE_CATEGORIES.includes(catParam) ? catParam : undefined;
  const page = Math.max(1, intParam(sp, "page") ?? 1);

  const supabase = await createClient();
  const { data } = await supabase.rpc("search_articles", {
    q: q ?? undefined,
    p_category: category,
    p_limit: PAGE_SIZE,
    p_offset: (page - 1) * PAGE_SIZE,
  });
  const rows = data ?? [];
  const total = Number(rows[0]?.total_count ?? 0);
  const [first, ...rest] = rows;
  const showFeatured = page === 1 && !q && first;

  const chip = (active: boolean) =>
    cn("shrink-0 rounded-xl border px-3.5 py-2 text-sm font-bold transition", active ? "border-navy-900 bg-navy-900 text-white" : "border-navy-200 bg-white text-navy-700 hover:border-brand-300");
  const href = (c?: string) => {
    const s = new URLSearchParams();
    if (q) s.set("q", q);
    if (c) s.set("category", c);
    const qs = s.toString();
    return qs ? `/articles?${qs}` : "/articles";
  };

  return (
    <>
      <PageHero icon={Newspaper} kicker={t.articles.hubTitle} title={t.articles.title} subtitle={t.articles.subtitle}>
        <div className="flex flex-wrap items-center gap-3">
          <SearchBar action="/articles" defaultValue={q ?? ""} hidden={{ category }} className="w-full max-w-2xl" />
          <LinkButton href="/dashboard/articles/new" variant="teal">
            <PenLine className="h-4.5 w-4.5" aria-hidden />
            {t.articles.write}
          </LinkButton>
        </div>
      </PageHero>
      <div className="container-page py-10">
        <div className="scrollbar-thin -mx-1 mb-8 flex gap-2 overflow-x-auto px-1 pb-1">
          <Link href={href()} className={chip(!category)}>{t.common.all}</Link>
          {ARTICLE_CATEGORIES.map((c) => (
            <Link key={c} href={href(c)} className={chip(category === c)}>{t.enums.articleCategories[c]}</Link>
          ))}
        </div>
        {rows.length === 0 ? (
          <EmptyState icon={SearchX} title={t.articles.empty} />
        ) : (
          <>
            {showFeatured ? <ArticleCard article={first} t={t} locale={locale} featured /> : null}
            <div className={cn("grid gap-5 md:grid-cols-2 lg:grid-cols-3", showFeatured && "mt-6")}>
              {(showFeatured ? rest : rows).map((a) => (
                <ArticleCard key={a.id} article={a} t={t} locale={locale} />
              ))}
            </div>
          </>
        )}
        <Pagination page={page} pageSize={PAGE_SIZE} total={total} basePath="/articles" params={sp} labels={{ previous: t.common.previous, next: t.common.next, of: t.common.of }} />
      </div>
    </>
  );
}
