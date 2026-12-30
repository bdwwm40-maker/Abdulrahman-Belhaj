import type { Metadata } from "next";
import { BookOpen } from "lucide-react";
import { getI18n } from "@/lib/i18n/server";
import { param } from "@/lib/utils";
import { PageHero } from "@/components/ui/misc";
import { SearchBar } from "@/components/library/search-bar";
import { ResourceBrowser } from "@/components/library/resource-browser";

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getI18n();
  return { title: t.library.booksTitle, description: t.library.booksSubtitle };
}

export default async function BooksPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const sp = await searchParams;
  const { t, locale } = await getI18n();
  return (
    <>
      <PageHero icon={BookOpen} kicker={t.library.title} title={t.library.booksTitle} subtitle={t.library.booksSubtitle}>
        <SearchBar action="/books" defaultValue={param(sp, "q") ?? ""} size="hero" className="max-w-3xl" hidden={{ category: param(sp, "category") }} />
      </PageHero>
      <ResourceBrowser sp={sp} t={t} locale={locale} basePath="/books" fixedKind="book" showCategoryChips />
    </>
  );
}
