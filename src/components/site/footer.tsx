import Link from "next/link";
import { ShieldCheck } from "lucide-react";
import { getI18n } from "@/lib/i18n/server";
import { Logos } from "./brand";

export async function SiteFooter() {
  const { t } = await getI18n();
  const year = new Date().getFullYear();

  const columns = [
    {
      title: t.footer.explore,
      links: [
        { href: "/library", label: t.nav.library },
        { href: "/books", label: t.nav.books },
        { href: "/curricula", label: t.nav.curricula },
        { href: "/departments", label: t.nav.departments },
      ],
    },
    {
      title: t.footer.resources,
      links: [
        { href: "/articles", label: t.articles.hubTitle },
        { href: "/assistant", label: t.nav.assistant },
        { href: "/search", label: t.search.title },
      ],
    },
    {
      title: t.footer.support,
      links: [
        { href: "/about", label: t.nav.about },
        { href: "/about#policy", label: t.footer.usagePolicy },
        { href: "/login", label: t.nav.login },
      ],
    },
  ];

  return (
    <footer className="relative mt-auto overflow-hidden bg-navy-950 text-navy-200">
      <div className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-teal-400/50 to-transparent" aria-hidden />
      <div className="container-page grid gap-10 py-14 md:grid-cols-12">
        <div className="md:col-span-5">
          <Logos size={48} framed />
          <p className="mt-5 text-lg font-extrabold text-white">{t.meta.siteName}</p>
          <p className="mt-2 max-w-md text-sm leading-7 text-navy-300">{t.footer.about}</p>
        </div>
        {columns.map((col) => (
          <div key={col.title} className="md:col-span-2 lg:col-span-2">
            <p className="mb-4 text-sm font-extrabold text-white">{col.title}</p>
            <ul className="space-y-2.5 text-sm">
              {col.links.map((l) => (
                <li key={l.href}>
                  <Link href={l.href} className="text-navy-300 transition hover:text-teal-300">
                    {l.label}
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </div>
      <div className="border-t border-white/10">
        <div className="container-page flex flex-col gap-3 py-6 text-xs text-navy-400 md:flex-row md:items-center md:justify-between">
          <p lang="en" dir="ltr" className="font-semibold text-navy-200">
            Faculty of Health Sciences – Al-Ajeilat / University of Zawia – Libya
          </p>
          <p className="flex items-center gap-1.5">
            <ShieldCheck className="h-3.5 w-3.5 text-teal-400" aria-hidden />
            {t.footer.educational} · © {year} {t.footer.rights}
          </p>
        </div>
      </div>
    </footer>
  );
}
