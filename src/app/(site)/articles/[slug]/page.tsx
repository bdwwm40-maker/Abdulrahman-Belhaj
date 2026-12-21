import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import { BookMarked, CalendarDays, ChevronLeft, Clock, PenLine, ShieldAlert, TriangleAlert, UserRound } from "lucide-react";
import { getI18n } from "@/lib/i18n/server";
import { fmt } from "@/lib/i18n";
import { createClient } from "@/lib/supabase/server";
import { getSessionUser } from "@/lib/auth";
import { getFavoriteIds } from "@/lib/data";
import { formatDate, readingMinutes, storagePublicUrl } from "@/lib/utils";
import { Markdown } from "@/components/library/markdown";
import { FavoriteButton, TrackView } from "@/components/library/engagement";
import { ArticleCard } from "@/components/library/cards";
import { Alert, Badge } from "@/components/ui/misc";
import { LinkButton } from "@/components/ui/button";

type Props = { params: Promise<{ slug: string }> };

async function loadArticle(slug: string) {
  const supabase = await createClient();
  const { data } = await supabase.from("articles").select("*").eq("slug", decodeURIComponent(slug)).maybeSingle();
  return data;
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const a = await loadArticle(slug);
  return a ? { title: a.title, description: a.excerpt ?? undefined } : {};
}

export default async function ArticlePage({ params }: Props) {
  const { slug } = await params;
  const article = await loadArticle(slug);
  if (!article) notFound();
  const { t, locale } = await getI18n();
  const user = await getSessionUser();
  const supabase = await createClient();
  const [favIds, moreRes] = await Promise.all([
    getFavoriteIds(user?.id, "article", [article.id]),
    supabase
      .from("articles")
      .select("id, slug, title, excerpt, category, cover_path, published_at, author_display, tags")
      .eq("status", "approved")
      .neq("id", article.id)
      .order("published_at", { ascending: false })
      .limit(3),
  ]);
  const cover = storagePublicUrl("article-media", article.cover_path);
  const references = (article.references_text ?? "").split("\n").map((s) => s.trim()).filter(Boolean);
  const canEdit = Boolean(user && (user.isEditor || article.author_id === user.id));

  return (
    <>
      {article.status === "approved" ? <TrackView itemType="article" itemId={article.id} /> : null}
      <article>
        <header className="hero-mesh relative overflow-hidden text-white">
          <div className="grid-lines pointer-events-none absolute inset-0" aria-hidden />
          <div className="container-page relative max-w-4xl py-12 lg:py-16">
            <nav className="mb-6 flex items-center gap-1.5 text-sm font-semibold text-navy-200" aria-label="breadcrumb">
              <Link href="/articles" className="hover:text-white">{t.articles.hubTitle}</Link>
              <ChevronLeft className="h-4 w-4 opacity-60 ltr:rotate-180" aria-hidden />
              <Link href={`/articles?category=${article.category}`} className="hover:text-white">{t.enums.articleCategories[article.category]}</Link>
            </nav>
            <Badge tone="teal">{t.enums.articleCategories[article.category]}</Badge>
            <h1 className="mt-4 text-3xl leading-[1.4] font-extrabold text-white sm:text-[2.6rem]" dir="auto">{article.title}</h1>
            {article.excerpt ? <p className="mt-4 text-lg leading-8 text-navy-100/90" dir="auto">{article.excerpt}</p> : null}
            <div className="mt-6 flex flex-wrap items-center gap-x-5 gap-y-2 text-sm font-semibold text-navy-200">
              {article.author_display ? (
                <span className="flex items-center gap-1.5"><UserRound className="h-4 w-4 text-teal-300" aria-hidden />{t.articles.by} {article.author_display}</span>
              ) : null}
              {article.published_at ? (
                <span className="flex items-center gap-1.5"><CalendarDays className="h-4 w-4 text-teal-300" aria-hidden />{formatDate(article.published_at, locale)}</span>
              ) : null}
              <span className="flex items-center gap-1.5"><Clock className="h-4 w-4 text-teal-300" aria-hidden />{fmt(t.articles.minRead, { n: readingMinutes(article.body) })}</span>
            </div>
          </div>
        </header>

        <div className="container-page max-w-4xl py-10">
          {article.status !== "approved" ? (
            <Alert tone="amber" icon={TriangleAlert} className="mb-6">{t.articles.pendingNotice} ({t.enums.status[article.status]})</Alert>
          ) : null}
          {cover ? (
            <div className="relative mb-8 aspect-[16/8] overflow-hidden rounded-3xl shadow-lift">
              <Image src={cover} alt="" fill unoptimized className="object-cover" />
            </div>
          ) : null}
          <div className="card p-6 sm:p-10">
            <Markdown>{article.body}</Markdown>

            {references.length ? (
              <section className="mt-10 border-t border-navy-100 pt-6">
                <h2 className="mb-3 flex items-center gap-2 text-lg font-extrabold">
                  <BookMarked className="h-5 w-5 text-brand-500" aria-hidden />
                  {t.articles.referencesTitle}
                </h2>
                <ol className="list-decimal space-y-2 ps-6 text-sm leading-7 text-navy-700 marker:font-bold marker:text-navy-400">
                  {references.map((r, i) => (
                    <li key={i} dir="auto" className="break-words">{r}</li>
                  ))}
                </ol>
              </section>
            ) : null}

            {article.tags?.length ? (
              <div className="mt-8 flex flex-wrap gap-1.5">
                {article.tags.map((tag) => (
                  <Link key={tag} href={`/articles?q=${encodeURIComponent(tag)}`} className="rounded-lg bg-navy-50 px-2.5 py-1 text-xs font-bold text-navy-600 hover:bg-brand-50">#{tag}</Link>
                ))}
              </div>
            ) : null}
          </div>

          <div className="mt-6 flex flex-wrap items-center justify-between gap-4">
            <p className="flex items-center gap-2 text-sm text-navy-500">
              <ShieldAlert className="h-4 w-4 shrink-0 text-amber-500" aria-hidden />
              {t.articles.disclaimer}
            </p>
            <div className="flex gap-2">
              {canEdit ? (
                <LinkButton href={`/dashboard/articles/${article.id}`} variant="outline">
                  <PenLine className="h-4 w-4" aria-hidden />
                  {t.common.edit}
                </LinkButton>
              ) : null}
              <FavoriteButton itemType="article" itemId={article.id} initial={favIds.has(article.id)} signedIn={Boolean(user)} />
            </div>
          </div>
        </div>
      </article>

      {moreRes.data?.length ? (
        <section className="border-t border-navy-100 bg-white py-12">
          <div className="container-page">
            <h2 className="section-title mb-6 text-2xl">{t.home.articlesTitle}</h2>
            <div className="grid gap-5 md:grid-cols-3">
              {moreRes.data.map((a) => (
                <ArticleCard key={a.id} article={a} t={t} locale={locale} />
              ))}
            </div>
          </div>
        </section>
      ) : null}
    </>
  );
}
