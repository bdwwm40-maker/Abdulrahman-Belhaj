import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import {
  Bot,
  BookOpenText,
  ChevronLeft,
  Download,
  ExternalLink,
  FileSearch,
  GraduationCap,
  Info,
  Lock,
  LogIn,
  Scale,
  TriangleAlert,
} from "lucide-react";
import { z } from "zod";
import { getI18n } from "@/lib/i18n/server";
import { pick } from "@/lib/i18n";
import { createClient } from "@/lib/supabase/server";
import { getSessionUser } from "@/lib/auth";
import { byId, getCategories, getDepartments, getFavoriteIds } from "@/lib/data";
import { formatNumber } from "@/lib/utils";
import { BookCover } from "@/components/library/book-cover";
import { AccessBadge, ResourceCard } from "@/components/library/cards";
import { CopyButton, FavoriteButton, TrackView } from "@/components/library/engagement";
import { Alert, Badge } from "@/components/ui/misc";
import { LinkButton } from "@/components/ui/button";

type Props = { params: Promise<{ id: string }> };

async function loadResource(id: string) {
  if (!z.string().uuid().safeParse(id).success) return null;
  const supabase = await createClient();
  const { data } = await supabase.from("resources").select("*").eq("id", id).maybeSingle();
  return data;
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { id } = await params;
  const r = await loadResource(id);
  if (!r) return {};
  return { title: r.title, description: r.description?.slice(0, 160) ?? undefined };
}

export default async function ResourcePage({ params }: Props) {
  const { id } = await params;
  const resource = await loadResource(id);
  if (!resource) notFound();

  const { t, locale } = await getI18n();
  const user = await getSessionUser();
  const supabase = await createClient();

  const [categories, departments, accessRes, refsRes, relatedRes, favIds] = await Promise.all([
    getCategories(),
    getDepartments(),
    resource.document_id && user
      ? supabase.rpc("document_access", { p_document_id: resource.document_id })
      : Promise.resolve({ data: null }),
    supabase.from("course_references").select("is_required, courses(id, code, name_ar, name_en)").eq("resource_id", resource.id),
    resource.category_id
      ? supabase
          .from("resources")
          .select("*")
          .eq("status", "approved")
          .eq("category_id", resource.category_id)
          .neq("id", resource.id)
          .order("view_count", { ascending: false })
          .limit(4)
      : Promise.resolve({ data: [] as never[] }),
    getFavoriteIds(user?.id, "resource", [resource.id]),
  ]);

  const category = resource.category_id ? byId(categories).get(resource.category_id) : undefined;
  const department = resource.department_id ? byId(departments).get(resource.department_id) : undefined;
  const access = accessRes.data?.[0];
  const title = locale === "en" && resource.title_en ? resource.title_en : resource.title;
  const altTitle = locale === "en" ? (resource.title_en ? resource.title : null) : resource.title_en;
  const authors = (resource.authors ?? []).filter(Boolean);

  const citation = [
    authors.length ? `${authors.join(", ")}.` : null,
    resource.publication_year ? `(${resource.publication_year}).` : null,
    `${resource.title_en || resource.title}${resource.edition ? ` (${resource.edition})` : ""}.`,
    resource.publisher ? `${resource.publisher}.` : null,
    resource.doi ? `https://doi.org/${resource.doi}` : resource.external_url,
  ]
    .filter(Boolean)
    .join(" ");

  const meta: [string, React.ReactNode][] = [
    [t.common.authors, authors.join("، ") || null],
    [t.common.year, resource.publication_year],
    [t.common.publisher, resource.publisher],
    [t.common.edition, resource.edition],
    [t.common.language, t.enums.languages[resource.language] ?? resource.language],
    [t.common.pagesCount, resource.page_count ?? access?.page_count ?? null],
    [t.common.isbn, resource.isbn ? <span className="ltr-nums font-mono text-sm">{resource.isbn}</span> : null],
    [t.common.doi, resource.doi ? <a className="ltr-nums font-mono text-sm text-brand-600 hover:underline" href={`https://doi.org/${resource.doi}`} target="_blank" rel="noreferrer">{resource.doi}</a> : null],
    [t.common.category, category ? pick(locale, category.name_ar, category.name_en) : null],
    [t.common.department, department ? <Link className="text-brand-600 hover:underline" href={`/departments/${department.slug}`}>{pick(locale, department.name_ar, department.name_en)}</Link> : null],
  ];

  const accessNote = {
    read_online: t.library.accessNoteRead,
    staff_only: t.library.accessNoteStaff,
    catalog_only: t.library.accessNoteCatalog,
    external: t.library.accessNoteExternal,
    public_download: null,
  }[resource.access_level];

  return (
    <>
      {resource.status === "approved" ? <TrackView itemType="resource" itemId={resource.id} /> : null}
      <section className="hero-mesh relative overflow-hidden">
        <div className="grid-lines pointer-events-none absolute inset-0" aria-hidden />
        <div className="container-page relative py-10 lg:py-14">
          <nav className="mb-6 flex items-center gap-1.5 text-sm font-semibold text-navy-200" aria-label="breadcrumb">
            <Link href="/library" className="hover:text-white">{t.library.title}</Link>
            <ChevronLeft className="h-4 w-4 opacity-60 ltr:rotate-180" aria-hidden />
            <span className="line-clamp-1 text-white/90">{title}</span>
          </nav>
          <div className="grid gap-8 md:grid-cols-[220px_1fr] lg:grid-cols-[260px_1fr]">
            <div className="mx-auto w-48 md:w-full">
              <BookCover title={title} subtitle={authors[0]} coverPath={resource.cover_path} color={category?.color} kindLabel={t.enums.resourceKinds[resource.kind]} size="lg" className="shadow-2xl" />
            </div>
            <div className="text-white">
              <div className="flex flex-wrap items-center gap-2">
                <Badge tone="navy" className="bg-white/15 ring-1 ring-white/20">{t.enums.resourceKinds[resource.kind]}</Badge>
                <AccessBadge level={resource.access_level} t={t} />
                {resource.is_featured ? <Badge tone="amber">{t.common.featured}</Badge> : null}
                {access?.index_status === "ready" ? (
                  <Badge tone="teal"><FileSearch className="h-3 w-3" aria-hidden />{t.common.indexedText}</Badge>
                ) : null}
              </div>
              <h1 className="mt-4 text-3xl leading-[1.35] font-extrabold text-white sm:text-4xl">{title}</h1>
              {altTitle ? <p className="mt-2 text-lg font-semibold text-navy-200" dir="auto">{altTitle}</p> : null}
              {resource.subtitle ? <p className="mt-1 text-base text-navy-200">{resource.subtitle}</p> : null}
              {authors.length ? <p className="mt-4 text-base font-bold text-teal-200">{authors.join("، ")}</p> : null}
              <p className="mt-2 text-sm text-navy-300">
                {[resource.publisher, resource.publication_year].filter(Boolean).join(" · ")}
                {resource.view_count ? ` · ${formatNumber(resource.view_count, locale)} ${t.common.views}` : ""}
              </p>

              <div className="mt-7 flex flex-wrap gap-3">
                {resource.document_id ? (
                  !user ? (
                    <LinkButton href={`/login?next=/library/${resource.id}`} variant="white" size="lg">
                      <LogIn className="h-5 w-5 rtl:-scale-x-100" aria-hidden />
                      {t.common.signInToContinue}
                    </LinkButton>
                  ) : access?.can_read ? (
                    <>
                      <LinkButton href={`/read/${resource.document_id}`} variant="white" size="lg">
                        <BookOpenText className="h-5 w-5" aria-hidden />
                        {t.common.readOnline}
                      </LinkButton>
                      {access.can_download ? (
                        <a href={`/api/documents/${resource.document_id}/file?download=1`} className="inline-flex h-13 items-center gap-2 rounded-xl border border-white/25 bg-white/10 px-6 font-bold text-white backdrop-blur transition hover:bg-white/20">
                          <Download className="h-5 w-5" aria-hidden />
                          {t.common.download}
                        </a>
                      ) : null}
                    </>
                  ) : (
                    <span className="inline-flex h-13 items-center gap-2 rounded-xl bg-white/10 px-5 text-sm font-bold text-navy-100 ring-1 ring-white/15">
                      <Lock className="h-4 w-4" aria-hidden />
                      {t.library.accessNoteStaff}
                    </span>
                  )
                ) : null}
                {resource.external_url ? (
                  <a href={resource.external_url} target="_blank" rel="noopener noreferrer" className="inline-flex h-13 items-center gap-2 rounded-xl bg-teal-500 px-6 font-bold text-white shadow-lg shadow-teal-500/30 transition hover:bg-teal-600">
                    <ExternalLink className="h-5 w-5" aria-hidden />
                    {t.common.openExternal}
                  </a>
                ) : null}
                <FavoriteButton itemType="resource" itemId={resource.id} initial={favIds.has(resource.id)} signedIn={Boolean(user)} className="h-13 border-white/25 bg-white/10 text-white hover:bg-white/20" />
              </div>
            </div>
          </div>
        </div>
      </section>

      <div className="container-page grid gap-8 py-10 lg:grid-cols-[1fr_340px]">
        <div className="space-y-6">
          {resource.status !== "approved" ? (
            <Alert tone="amber" icon={TriangleAlert}>{t.library.pendingReview} ({t.enums.status[resource.status]})</Alert>
          ) : null}
          {accessNote ? <Alert tone={resource.access_level === "external" ? "teal" : "brand"} icon={Info}>{accessNote}</Alert> : null}

          {resource.description ? (
            <section className="card p-6">
              <h2 className="mb-3 text-lg font-extrabold">{t.common.description}</h2>
              <p className="leading-8 whitespace-pre-line text-navy-700">{resource.description}</p>
              {resource.keywords?.length ? (
                <div className="mt-5 flex flex-wrap gap-1.5">
                  {resource.keywords.map((k) => (
                    <Link key={k} href={`/search?q=${encodeURIComponent(k)}`} className="rounded-lg bg-navy-50 px-2.5 py-1 text-xs font-bold text-navy-600 hover:bg-brand-50 hover:text-brand-700">
                      #{k}
                    </Link>
                  ))}
                </div>
              ) : null}
            </section>
          ) : null}

          {refsRes.data?.length ? (
            <section className="card p-6">
              <h2 className="mb-4 flex items-center gap-2 text-lg font-extrabold">
                <GraduationCap className="h-5 w-5 text-teal-500" aria-hidden />
                {t.library.usedInCourses}
              </h2>
              <ul className="grid gap-2 sm:grid-cols-2">
                {refsRes.data.map((ref) =>
                  ref.courses ? (
                    <li key={ref.courses.id}>
                      <Link href={`/courses/${ref.courses.id}`} className="flex items-center gap-3 rounded-xl border border-navy-100 p-3 transition hover:border-brand-200 hover:bg-brand-50/40">
                        <span className="rounded-md bg-navy-900 px-2 py-0.5 font-mono text-xs font-bold text-white ltr-nums">{ref.courses.code}</span>
                        <span className="min-w-0 flex-1 truncate text-sm font-bold text-navy-800">{pick(locale, ref.courses.name_ar, ref.courses.name_en)}</span>
                        {ref.is_required ? <Badge tone="teal">{t.curricula.requiredText}</Badge> : null}
                      </Link>
                    </li>
                  ) : null,
                )}
              </ul>
            </section>
          ) : null}

          <section className="card p-6">
            <div className="mb-3 flex items-center justify-between gap-3">
              <h2 className="text-lg font-extrabold">{t.library.citation}</h2>
              <CopyButton text={citation} label={t.library.copyCitation} doneLabel={t.library.copied} />
            </div>
            <p dir="ltr" lang="en" className="rounded-xl bg-navy-50 p-4 text-start font-mono text-[13px] leading-6 text-navy-700">{citation}</p>
          </section>
        </div>

        <aside className="space-y-6">
          <section className="card overflow-hidden">
            <h2 className="border-b border-navy-50 px-5 py-4 text-base font-extrabold">{t.common.details}</h2>
            <dl className="divide-y divide-navy-50">
              {meta
                .filter(([, v]) => v !== null && v !== undefined && v !== "")
                .map(([k, v]) => (
                  <div key={k} className="grid grid-cols-[7.5rem_1fr] gap-3 px-5 py-3 text-sm">
                    <dt className="font-semibold text-navy-500">{k}</dt>
                    <dd className="font-bold text-navy-800">{v}</dd>
                  </div>
                ))}
            </dl>
          </section>

          <section className="card p-5">
            <h2 className="mb-3 flex items-center gap-2 text-base font-extrabold">
              <Scale className="h-4.5 w-4.5 text-brand-500" aria-hidden />
              {t.manage.copyrightSection}
            </h2>
            <dl className="space-y-2 text-sm">
              <div>
                <dt className="font-semibold text-navy-500">{t.common.license}</dt>
                <dd className="font-bold text-navy-800">{resource.license || t.common.notSpecified}</dd>
              </div>
              {resource.copyright_holder ? (
                <div>
                  <dt className="font-semibold text-navy-500">{t.common.copyright}</dt>
                  <dd className="font-bold text-navy-800">{resource.copyright_holder}</dd>
                </div>
              ) : null}
              {resource.copyright_notes ? <p className="pt-1 text-xs leading-6 text-navy-500">{resource.copyright_notes}</p> : null}
            </dl>
          </section>

          <LinkButton href={`/assistant?resource=${resource.id}`} variant="secondary" className="w-full">
            <Bot className="h-5 w-5" aria-hidden />
            {t.library.askAssistant}
          </LinkButton>
        </aside>
      </div>

      {relatedRes.data?.length ? (
        <section className="border-t border-navy-100 bg-white py-12">
          <div className="container-page">
            <h2 className="section-title mb-6 text-2xl">{t.library.related}</h2>
            <div className="grid grid-cols-2 gap-x-3 gap-y-6 sm:grid-cols-4">
              {relatedRes.data.map((r) => (
                <ResourceCard key={r.id} resource={r} category={category} t={t} locale={locale} />
              ))}
            </div>
          </div>
        </section>
      ) : null}
    </>
  );
}
