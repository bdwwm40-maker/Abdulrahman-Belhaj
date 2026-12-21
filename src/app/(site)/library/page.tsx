import type { Metadata } from "next";
import { Library } from "lucide-react";
import { getI18n } from "@/lib/i18n/server";
import { param } from "@/lib/utils";
import { PageHero } from "@/components/ui/misc";
import { SearchBar } from "@/components/library/search-bar";
import { ResourceBrowser } from "@/components/library/resource-browser";

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getI18n();
  return { title: t.library.title, description: t.library.subtitle };
}

export default async function LibraryPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const sp = await searchParams;
  const { t, locale } = await getI18n();
  return (
    <>
      <PageHero icon={Library} kicker={t.meta.facultyName} title={t.library.title} subtitle={t.library.subtitle}>
        <SearchBar action="/library" defaultValue={param(sp, "q") ?? ""} size="hero" className="max-w-3xl" />
      </PageHero>
      <ResourceBrowser sp={sp} t={t} locale={locale} basePath="/library" />
    </>
  );
}
