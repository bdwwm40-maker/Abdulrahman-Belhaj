import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Award, ChevronLeft, GraduationCap, Library, UserRound } from "lucide-react";
import { getI18n } from "@/lib/i18n/server";
import { fmt, pick } from "@/lib/i18n";
import { createClient } from "@/lib/supabase/server";
import { byId, getCategories, getDepartments } from "@/lib/data";
import { CourseCard, ResourceCard } from "@/components/library/cards";
import { DynamicIcon } from "@/components/ui/dynamic-icon";
import { LinkButton } from "@/components/ui/button";
import { Badge } from "@/components/ui/misc";

type Props = { params: Promise<{ slug: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const d = (await getDepartments()).find((x) => x.slug === slug);
  return d ? { title: d.name_ar, description: d.description_ar ?? undefined } : {};
}

export default async function DepartmentPage({ params }: Props) {
  const { slug } = await params;
  const { t, locale } = await getI18n();
  const department = (await getDepartments()).find((d) => d.slug === slug);
  if (!department) notFound();

  const supabase = await createClient();
  const [programsRes, coursesRes, resourcesRes, categories] = await Promise.all([
    supabase.from("programs").select("*").eq("department_id", department.id).order("name_ar"),
    supabase.from("courses").select("*").eq("department_id", department.id).eq("is_active", true).order("academic_year").order("semester").order("code"),
    supabase.from("resources").select("*").eq("department_id", department.id).eq("status", "approved").order("view_count", { ascending: false }).limit(8),
    getCategories(),
  ]);
  const color = department.color ?? "#1e62cc";
  const categoryMap = byId(categories);
  const description = pick(locale, department.description_ar, department.description_en);

  return (
    <>
      <section className="relative overflow-hidden text-white" style={{ background: `linear-gradient(135deg, #061024 0%, #0b1a36 45%, ${color} 140%)` }}>
        <div className="grid-lines pointer-events-none absolute inset-0" aria-hidden />
        <div className="container-page relative py-12 lg:py-16">
          <nav className="mb-6 flex items-center gap-1.5 text-sm font-semibold text-navy-200" aria-label="breadcrumb">
            <Link href="/departments" className="hover:text-white">{t.departments.title}</Link>
            <ChevronLeft className="h-4 w-4 opacity-60 ltr:rotate-180" aria-hidden />
          </nav>
          <div className="flex flex-wrap items-start gap-5">
            <div className="grid h-16 w-16 place-items-center rounded-2xl bg-white/12 ring-1 ring-white/20 backdrop-blur">
              <DynamicIcon name={department.icon} className="h-8 w-8 text-teal-200" />
            </div>
            <div className="max-w-3xl flex-1">
              <h1 className="text-3xl font-extrabold text-white sm:text-4xl">{pick(locale, department.name_ar, department.name_en)}</h1>
              {locale === "ar" && department.name_en ? <p className="mt-1 text-lg font-semibold text-navy-200" lang="en" dir="ltr">{department.name_en}</p> : null}
              {description ? <p className="mt-4 text-base leading-8 text-navy-100/90">{description}</p> : null}
              {department.head_name ? (
                <p className="mt-4 flex items-center gap-2 text-sm font-bold text-navy-100">
                  <UserRound className="h-4 w-4 text-teal-300" aria-hidden />
                  {t.departments.head}: {department.head_name}
                </p>
              ) : null}
            </div>
          </div>
        </div>
      </section>

      <div className="container-page space-y-14 py-12">
        {programsRes.data?.length ? (
          <section>
            <h2 className="mb-5 flex items-center gap-2 text-xl font-extrabold">
              <Award className="h-5 w-5 text-amber-500" aria-hidden />
              {t.departments.programs}
            </h2>
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {programsRes.data.map((p) => (
                <div key={p.id} className="card p-5">
                  <Badge tone="amber">{t.enums.degrees[p.degree] ?? p.degree}</Badge>
                  <p className="mt-3 text-lg font-extrabold text-navy-900">{pick(locale, p.name_ar, p.name_en)}</p>
                  {p.duration_years ? <p className="mt-1 text-sm font-semibold text-navy-500">{fmt(t.departments.years, { n: p.duration_years })}</p> : null}
                </div>
              ))}
            </div>
          </section>
        ) : null}

        <section>
          <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
            <h2 className="flex items-center gap-2 text-xl font-extrabold">
              <GraduationCap className="h-5 w-5 text-brand-500" aria-hidden />
              {t.departments.courses}
            </h2>
            <LinkButton href={`/curricula?department=${department.slug}`} variant="outline" size="sm">{t.common.viewAll}</LinkButton>
          </div>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {(coursesRes.data ?? []).map((c) => (
              <CourseCard key={c.id} course={c} department={department} t={t} locale={locale} />
            ))}
          </div>
        </section>

        {resourcesRes.data?.length ? (
          <section>
            <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
              <h2 className="flex items-center gap-2 text-xl font-extrabold">
                <Library className="h-5 w-5 text-teal-500" aria-hidden />
                {t.departments.resources}
              </h2>
              <LinkButton href={`/library?department=${department.slug}`} variant="outline" size="sm">{t.common.viewAll}</LinkButton>
            </div>
            <div className="grid grid-cols-2 gap-x-3 gap-y-6 sm:grid-cols-4">
              {resourcesRes.data.map((r) => (
                <ResourceCard key={r.id} resource={r} category={categoryMap.get(r.category_id ?? "")} t={t} locale={locale} />
              ))}
            </div>
          </section>
        ) : null}
      </div>
    </>
  );
}
