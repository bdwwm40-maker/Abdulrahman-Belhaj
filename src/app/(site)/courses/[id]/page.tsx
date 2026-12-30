import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import {
  Bot,
  BookOpenText,
  ChevronLeft,
  ClipboardList,
  Download,
  ExternalLink,
  FileText,
  FolderOpen,
  GraduationCap,
  Library,
  Lock,
  LogIn,
  Presentation,
  Settings2,
  UserRound,
} from "lucide-react";
import { z } from "zod";
import { getI18n } from "@/lib/i18n/server";
import { fmt, pick } from "@/lib/i18n";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient, hasAdminClient } from "@/lib/supabase/admin";
import { getSessionUser } from "@/lib/auth";
import { getCategories, byId, getFavoriteIds, type Material } from "@/lib/data";
import { formatBytes } from "@/lib/utils";
import { AnnouncementList } from "@/components/library/announcements";
import { FavoriteButton, TrackView } from "@/components/library/engagement";
import { BookCover } from "@/components/library/book-cover";
import { Badge, EmptyState, statusTone } from "@/components/ui/misc";
import { LinkButton } from "@/components/ui/button";
import { DynamicIcon } from "@/components/ui/dynamic-icon";

type Props = { params: Promise<{ id: string }> };

async function loadCourse(id: string) {
  if (!z.string().uuid().safeParse(id).success) return null;
  const supabase = await createClient();
  const { data } = await supabase.from("courses").select("*, departments(*), programs(*)").eq("id", id).maybeSingle();
  return data;
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { id } = await params;
  const c = await loadCourse(id);
  if (!c) return {};
  return { title: `${c.code} · ${c.name_ar}`, description: c.description_ar?.slice(0, 160) ?? undefined };
}

const typeIcon = { lecture: FileText, slides: Presentation, document: FileText, reference: Library, exam: ClipboardList, practice: ClipboardList, syllabus: GraduationCap, other: FolderOpen };

export default async function CoursePage({ params }: Props) {
  const { id } = await params;
  const course = await loadCourse(id);
  if (!course) notFound();
  const { t, locale } = await getI18n();
  const user = await getSessionUser();
  const supabase = await createClient();
  const nowIso = new Date().toISOString();

  const [materialsRes, refsRes, annRes, instructorRes, categories, favIds] = await Promise.all([
    user
      ? supabase.from("materials").select("*").eq("course_id", course.id).neq("status", "archived").order("week_number", { ascending: true, nullsFirst: false }).order("sort_order").order("created_at")
      : Promise.resolve({ data: [] as Material[] }),
    supabase.from("course_references").select("is_required, resources(*)").eq("course_id", course.id),
    supabase.from("announcements").select("*").eq("course_id", course.id).lte("published_at", nowIso).or(`expires_at.is.null,expires_at.gt.${nowIso}`).order("published_at", { ascending: false }).limit(5),
    course.instructor_id ? supabase.from("public_profiles").select("*").eq("id", course.instructor_id).maybeSingle() : Promise.resolve({ data: null }),
    getCategories(),
    getFavoriteIds(user?.id, "course", [course.id]),
  ]);

  const materials = materialsRes.data ?? [];
  // File metadata for materials the user is already allowed to see (RLS-filtered above).
  const docIds = materials.map((m) => m.document_id).filter((x): x is string => Boolean(x));
  const docMeta = new Map<string, { file_ext: string | null; size_bytes: number | null; page_count: number | null }>();
  if (docIds.length && hasAdminClient()) {
    const { data } = await createAdminClient().from("documents").select("id, file_ext, size_bytes, page_count").in("id", docIds);
    for (const d of data ?? []) docMeta.set(d.id, d);
  }

  const weeks = new Map<number | null, Material[]>();
  for (const m of materials) {
    const k = m.week_number ?? null;
    if (!weeks.has(k)) weeks.set(k, []);
    weeks.get(k)!.push(m);
  }
  const weekKeys = [...weeks.keys()].sort((a, b) => (a ?? -1) - (b ?? -1));

  const dept = course.departments;
  const instructorName = instructorRes.data?.full_name
    ? `${instructorRes.data.academic_title ? `${instructorRes.data.academic_title} ` : ""}${instructorRes.data.full_name}`
    : course.instructor_name;
  const canManage = Boolean(user && (user.isEditor || course.instructor_id === user.id));
  const categoryMap = byId(categories);
  const description = pick(locale, course.description_ar, course.description_en);

  return (
    <>
      <TrackView itemType="course" itemId={course.id} />
      <section className="hero-mesh relative overflow-hidden text-white">
        <div className="grid-lines pointer-events-none absolute inset-0" aria-hidden />
        <div className="container-page relative py-10 lg:py-14">
          <nav className="mb-6 flex items-center gap-1.5 text-sm font-semibold text-navy-200" aria-label="breadcrumb">
            <Link href="/curricula" className="hover:text-white">{t.curricula.title}</Link>
            {dept ? (
              <>
                <ChevronLeft className="h-4 w-4 opacity-60 ltr:rotate-180" aria-hidden />
                <Link href={`/curricula?department=${dept.slug}`} className="hover:text-white">{pick(locale, dept.name_ar, dept.name_en)}</Link>
              </>
            ) : null}
          </nav>
          <div className="flex flex-wrap items-start justify-between gap-6">
            <div className="max-w-3xl">
              <span className="rounded-lg bg-white/15 px-3 py-1 font-mono text-sm font-bold tracking-wide ring-1 ring-white/20 ltr-nums">{course.code}</span>
              <h1 className="mt-4 text-3xl font-extrabold text-white sm:text-4xl">{pick(locale, course.name_ar, course.name_en)}</h1>
              {locale === "ar" && course.name_en ? <p className="mt-1 text-lg font-semibold text-navy-200" lang="en" dir="ltr">{course.name_en}</p> : null}
              <div className="mt-5 flex flex-wrap gap-2">
                <Badge tone="brand">{t.enums.years[course.academic_year]}</Badge>
                <Badge tone="teal">{t.enums.semesters[course.semester]}</Badge>
                {course.credit_hours ? <Badge tone="gray">{course.credit_hours} {t.common.creditHours}</Badge> : null}
                {dept ? (
                  <Badge tone="gray">
                    <DynamicIcon name={dept.icon} className="h-3 w-3" />
                    {pick(locale, dept.name_ar, dept.name_en)}
                  </Badge>
                ) : null}
                {course.programs ? <Badge tone="gray">{pick(locale, course.programs.name_ar, course.programs.name_en)}</Badge> : null}
              </div>
              {instructorName ? (
                <p className="mt-5 flex items-center gap-2 text-sm font-bold text-navy-100">
                  <UserRound className="h-4 w-4 text-teal-300" aria-hidden />
                  {t.common.instructor}: {instructorName}
                </p>
              ) : null}
            </div>
            <div className="flex flex-wrap gap-2">
              <FavoriteButton itemType="course" itemId={course.id} initial={favIds.has(course.id)} signedIn={Boolean(user)} className="border-white/25 bg-white/10 text-white hover:bg-white/20" />
              {canManage ? (
                <LinkButton href={`/dashboard/teaching/${course.id}`} variant="white">
                  <Settings2 className="h-4.5 w-4.5" aria-hidden />
                  {t.manage.manageMaterials}
                </LinkButton>
              ) : null}
            </div>
          </div>
        </div>
      </section>

      <div className="container-page grid gap-8 py-10 lg:grid-cols-[1fr_360px]">
        <div className="space-y-8">
          {description ? (
            <section className="card p-6">
              <h2 className="mb-3 text-lg font-extrabold">{t.curricula.aboutCourse}</h2>
              <p className="leading-8 whitespace-pre-line text-navy-700">{description}</p>
            </section>
          ) : null}

          <section>
            <h2 className="mb-4 flex items-center gap-2 text-xl font-extrabold">
              <FolderOpen className="h-5 w-5 text-brand-500" aria-hidden />
              {t.curricula.materials}
            </h2>
            {!user ? (
              <EmptyState
                icon={Lock}
                title={t.common.signInToContinue}
                text={t.curricula.signInForMaterials}
                action={<LinkButton href={`/login?next=/courses/${course.id}`}><LogIn className="h-4 w-4 rtl:-scale-x-100" aria-hidden />{t.nav.login}</LinkButton>}
              />
            ) : materials.length === 0 ? (
              <EmptyState icon={FolderOpen} title={t.curricula.noMaterials} />
            ) : (
              <div className="space-y-6">
                {weekKeys.map((w) => (
                  <div key={w ?? "general"} className="card overflow-hidden">
                    <div className="flex items-center gap-2 border-b border-navy-50 bg-navy-50/50 px-5 py-3 text-sm font-extrabold text-navy-700">
                      <span className="h-2 w-2 rounded-full bg-brand-400" aria-hidden />
                      {w ? fmt(t.curricula.week, { n: w }) : t.curricula.general}
                    </div>
                    <ul className="divide-y divide-navy-50">
                      {weeks.get(w)!.map((m) => {
                        const Icon = typeIcon[m.material_type] ?? FileText;
                        const meta = m.document_id ? docMeta.get(m.document_id) : undefined;
                        const canDownload = m.allow_download || Boolean(user?.isStaff);
                        return (
                          <li key={m.id} id={`m-${m.id}`} className="flex scroll-mt-24 flex-wrap items-center gap-4 px-5 py-4 target:bg-brand-50/60">
                            <span className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-brand-50 text-brand-600">
                              <Icon className="h-5 w-5" aria-hidden />
                            </span>
                            <div className="min-w-0 flex-1">
                              <div className="flex flex-wrap items-center gap-2">
                                <p className="font-bold text-navy-900">{m.title}</p>
                                <Badge tone="gray">{t.enums.materialTypes[m.material_type]}</Badge>
                                {m.visibility === "staff" ? <Badge tone="amber"><Lock className="h-3 w-3" aria-hidden />{t.curricula.staffOnlyBadge}</Badge> : null}
                                {m.status !== "approved" ? <Badge tone={statusTone[m.status]}>{t.enums.status[m.status]}</Badge> : null}
                              </div>
                              {m.description ? <p className="mt-1 text-sm leading-6 text-navy-500">{m.description}</p> : null}
                              {meta ? (
                                <p className="mt-1 text-xs font-semibold text-navy-400 uppercase ltr-nums">
                                  {[meta.file_ext, formatBytes(meta.size_bytes), meta.page_count ? `${meta.page_count} ${t.common.pages}` : null].filter(Boolean).join(" · ")}
                                </p>
                              ) : null}
                            </div>
                            <div className="flex flex-wrap gap-2">
                              {m.document_id ? (
                                <LinkButton href={`/read/${m.document_id}`} size="sm" variant="outline">
                                  <BookOpenText className="h-4 w-4" aria-hidden />
                                  {t.common.readOnline}
                                </LinkButton>
                              ) : null}
                              {m.document_id && canDownload ? (
                                <a href={`/api/documents/${m.document_id}/file?download=1`} className="inline-flex h-9 items-center gap-2 rounded-xl bg-navy-900 px-3.5 text-sm font-bold text-white hover:bg-navy-800">
                                  <Download className="h-4 w-4" aria-hidden />
                                  {t.common.download}
                                </a>
                              ) : null}
                              {m.external_url ? (
                                <a href={m.external_url} target="_blank" rel="noopener noreferrer" className="inline-flex h-9 items-center gap-2 rounded-xl border border-navy-200 px-3.5 text-sm font-bold text-navy-700 hover:bg-navy-50">
                                  <ExternalLink className="h-4 w-4" aria-hidden />
                                  {t.common.openExternal}
                                </a>
                              ) : null}
                            </div>
                          </li>
                        );
                      })}
                    </ul>
                  </div>
                ))}
              </div>
            )}
          </section>

          <section>
            <h2 className="mb-4 flex items-center gap-2 text-xl font-extrabold">
              <Library className="h-5 w-5 text-teal-500" aria-hidden />
              {t.curricula.textbooks}
            </h2>
            {refsRes.data?.filter((r) => r.resources).length ? (
              <div className="grid gap-3 sm:grid-cols-2">
                {refsRes.data
                  .filter((r) => r.resources)
                  .map(({ resources: r, is_required }) => (
                    <Link key={r!.id} href={`/library/${r!.id}`} className="card card-hover flex gap-4 p-3">
                      <BookCover className="w-16 shrink-0" size="sm" title={locale === "en" && r!.title_en ? r!.title_en : r!.title} coverPath={r!.cover_path} color={categoryMap.get(r!.category_id ?? "")?.color} />
                      <div className="min-w-0 py-1">
                        <Badge tone={is_required ? "teal" : "gray"}>{is_required ? t.curricula.requiredText : t.curricula.supplementaryText}</Badge>
                        <p className="mt-2 line-clamp-2 font-bold text-navy-900">{locale === "en" && r!.title_en ? r!.title_en : r!.title}</p>
                        <p className="mt-0.5 line-clamp-1 text-xs text-navy-500">{(r!.authors ?? []).join("، ")}</p>
                      </div>
                    </Link>
                  ))}
              </div>
            ) : (
              <p className="rounded-2xl border border-dashed border-navy-200 px-4 py-6 text-center text-sm text-navy-500">{t.common.noResults}</p>
            )}
          </section>
        </div>

        <aside className="space-y-6">
          <div className="card p-5">
            <div className="mb-3 grid h-11 w-11 place-items-center rounded-xl bg-gradient-to-br from-brand-500 to-teal-500 text-white">
              <Bot className="h-5 w-5" aria-hidden />
            </div>
            <p className="font-extrabold text-navy-900">{t.curricula.askAboutCourse}</p>
            <p className="mt-1 text-sm leading-6 text-navy-500">{t.assistant.subtitle}</p>
            <LinkButton href={`/assistant?course=${course.id}`} variant="secondary" className="mt-4 w-full">{t.home.aiCta}</LinkButton>
          </div>
          <div>
            <h2 className="mb-3 text-base font-extrabold">{t.curricula.courseAnnouncements}</h2>
            <AnnouncementList items={annRes.data ?? []} t={t} locale={locale} />
          </div>
        </aside>
      </div>
    </>
  );
}
