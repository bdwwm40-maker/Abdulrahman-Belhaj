import type { Metadata } from "next";
import Link from "next/link";
import { GraduationCap, SearchX } from "lucide-react";
import { getI18n } from "@/lib/i18n/server";
import { fmt, pick } from "@/lib/i18n";
import { createClient } from "@/lib/supabase/server";
import { byId, getDepartments } from "@/lib/data";
import { cn, intParam, param } from "@/lib/utils";
import { EmptyState, PageHero } from "@/components/ui/misc";
import { CourseCard } from "@/components/library/cards";
import { DynamicIcon } from "@/components/ui/dynamic-icon";
import { SearchBar } from "@/components/library/search-bar";

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getI18n();
  return { title: t.curricula.title, description: t.curricula.subtitle };
}

export default async function CurriculaPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const sp = await searchParams;
  const { t, locale } = await getI18n();
  const departments = await getDepartments();
  const deptSlug = param(sp, "department");
  const dept = departments.find((d) => d.slug === deptSlug);
  const year = intParam(sp, "year");
  const semester = intParam(sp, "semester");
  const q = param(sp, "q");

  const supabase = await createClient();
  const { data } = await supabase.rpc("search_courses", {
    q: q ?? undefined,
    p_department: dept?.id,
    p_year: year,
    p_semester: semester,
    p_limit: 500,
  });
  const courses = (data ?? []).slice().sort((a, b) => a.academic_year - b.academic_year || a.semester - b.semester || a.code.localeCompare(b.code));
  const deptMap = byId(departments);

  const groups = new Map<number, Map<number, typeof courses>>();
  for (const c of courses) {
    if (!groups.has(c.academic_year)) groups.set(c.academic_year, new Map());
    const g = groups.get(c.academic_year)!;
    if (!g.has(c.semester)) g.set(c.semester, []);
    g.get(c.semester)!.push(c);
  }

  const href = (patch: Record<string, string | number | undefined>) => {
    const s = new URLSearchParams();
    const merged = { department: deptSlug, year, semester, q, ...patch };
    for (const [k, v] of Object.entries(merged)) if (v !== undefined && v !== "") s.set(k, String(v));
    const qs = s.toString();
    return qs ? `/curricula?${qs}` : "/curricula";
  };

  const chip = (active: boolean) =>
    cn(
      "inline-flex shrink-0 items-center gap-2 rounded-xl border px-3.5 py-2 text-sm font-bold transition",
      active ? "border-navy-900 bg-navy-900 text-white shadow-sm" : "border-navy-200 bg-white text-navy-700 hover:border-brand-300",
    );

  return (
    <>
      <PageHero icon={GraduationCap} kicker={t.meta.facultyName} title={t.curricula.title} subtitle={t.curricula.subtitle}>
        <SearchBar action="/curricula" defaultValue={q ?? ""} hidden={{ department: deptSlug, year: year?.toString(), semester: semester?.toString() }} className="max-w-2xl" />
      </PageHero>

      <div className="container-page py-10">
        <div className="space-y-4">
          <div className="scrollbar-thin -mx-1 flex gap-2 overflow-x-auto px-1 pb-1">
            <Link href={href({ department: undefined })} className={chip(!dept)}>{t.curricula.allDepartments}</Link>
            {departments.map((d) => (
              <Link key={d.id} href={href({ department: d.slug })} className={chip(dept?.id === d.id)}>
                <DynamicIcon name={d.icon} className="h-4 w-4" />
                {pick(locale, d.name_ar, d.name_en)}
              </Link>
            ))}
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-sm font-bold text-navy-500">{t.common.academicYear}:</span>
            <Link href={href({ year: undefined })} className={chip(!year)}>{t.common.all}</Link>
            {[1, 2, 3, 4].map((y) => (
              <Link key={y} href={href({ year: y })} className={chip(year === y)}>{t.enums.years[y]}</Link>
            ))}
            <span className="ms-3 text-sm font-bold text-navy-500">{t.common.semester}:</span>
            <Link href={href({ semester: undefined })} className={chip(!semester)}>{t.common.all}</Link>
            {[1, 2].map((s) => (
              <Link key={s} href={href({ semester: s })} className={chip(semester === s)}>{t.enums.semesters[s]}</Link>
            ))}
          </div>
        </div>

        <p className="mt-6 text-sm font-bold text-navy-500">{fmt(t.curricula.coursesCount, { count: courses.length })}</p>

        {courses.length === 0 ? (
          <EmptyState icon={SearchX} title={t.curricula.noCourses} className="mt-6" />
        ) : (
          <div className="mt-6 space-y-12">
            {[...groups.entries()].map(([y, semesters]) => (
              <section key={y}>
                <div className="mb-5 flex items-center gap-3">
                  <span className="grid h-11 w-11 place-items-center rounded-2xl bg-gradient-to-br from-brand-600 to-navy-900 text-lg font-black text-white shadow-sm">{y}</span>
                  <h2 className="text-2xl font-extrabold">{t.enums.years[y] ?? y}</h2>
                  <span className="h-px flex-1 bg-navy-100" aria-hidden />
                </div>
                <div className="space-y-8">
                  {[...semesters.entries()].map(([s, list]) => (
                    <div key={s}>
                      <h3 className="mb-3 flex items-center gap-2 text-sm font-extrabold text-teal-700">
                        <span className="h-2 w-2 rounded-full bg-teal-400" aria-hidden />
                        {t.enums.semesters[s] ?? s}
                      </h3>
                      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                        {list.map((c) => (
                          <CourseCard key={c.id} course={c} department={deptMap.get(c.department_id)} t={t} locale={locale} />
                        ))}
                      </div>
                    </div>
                  ))}
                </div>
              </section>
            ))}
          </div>
        )}
      </div>
    </>
  );
}
