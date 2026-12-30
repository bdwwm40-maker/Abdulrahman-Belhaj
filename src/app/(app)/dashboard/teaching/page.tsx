import type { Metadata } from "next";
import Link from "next/link";
import { ArrowUpRight, BookMarked, FolderOpen } from "lucide-react";
import { requireRole, STAFF_ROLES } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { getDepartments } from "@/lib/data";
import { getI18n } from "@/lib/i18n/server";
import { fmt, pick } from "@/lib/i18n";
import { param } from "@/lib/utils";
import { DashHeader, Panel, Table } from "@/components/dashboard/header";
import { Badge, EmptyState } from "@/components/ui/misc";
import { Input, Select } from "@/components/ui/form";
import { Button } from "@/components/ui/button";

export const metadata: Metadata = { title: "Teaching" };

type Row = {
  id: string;
  code: string;
  name_ar: string;
  name_en: string;
  academic_year: number;
  semester: number;
  department_id: string;
  instructor_name: string | null;
  instructor_id: string | null;
  materials: { status: string }[];
};

export default async function TeachingPage({ searchParams }: PageProps<"/dashboard/teaching">) {
  const sp = await searchParams;
  const user = await requireRole(STAFF_ROLES, "/dashboard/teaching");
  const { t, locale } = await getI18n();
  const supabase = await createClient();
  const departments = await getDepartments();
  const depMap = new Map(departments.map((d) => [d.id, d]));
  const q = param(sp, "q");
  const dep = param(sp, "department");
  const showAll = user.isEditor && (Boolean(q) || Boolean(dep) || param(sp, "all") === "1");

  const select = "id, code, name_ar, name_en, academic_year, semester, department_id, instructor_name, instructor_id, materials(status)";
  const mine = await supabase.from("courses").select(select).eq("instructor_id", user.id).order("academic_year").order("code");
  let all: Row[] = [];
  if (showAll) {
    let query = supabase.from("courses").select(select).order("academic_year").order("code").limit(200);
    if (dep) query = query.eq("department_id", dep);
    if (q) {
      const safe = q.replace(/[%_,()]/g, " ").slice(0, 60);
      query = query.or(`code.ilike.%${safe}%,name_ar.ilike.%${safe}%,name_en.ilike.%${safe}%`);
    }
    all = ((await query).data ?? []) as Row[];
  }

  const renderTable = (rows: Row[]) => (
    <Table>
      <thead>
        <tr>
          <th>{t.common.code}</th>
          <th>{t.common.title}</th>
          <th>{t.common.academicYear}</th>
          <th>{t.curricula.materials}</th>
          <th className="text-end">{t.common.actions}</th>
        </tr>
      </thead>
      <tbody>
        {rows.map((c) => {
          const pending = c.materials.filter((m) => m.status === "pending").length;
          const d = depMap.get(c.department_id);
          return (
            <tr key={c.id}>
              <td>
                <span className="rounded-md bg-navy-900 px-2 py-0.5 font-mono text-xs font-bold text-white ltr-nums">{c.code}</span>
              </td>
              <td>
                <Link href={`/dashboard/teaching/${c.id}`} className="font-bold text-navy-900 hover:text-brand-700">
                  {pick(locale, c.name_ar, c.name_en)}
                </Link>
                <p className="text-xs text-navy-500">
                  {d ? pick(locale, d.name_ar, d.name_en) : ""}
                  {c.instructor_name ? ` · ${c.instructor_name}` : ""}
                </p>
              </td>
              <td className="text-navy-600">
                <span className="block">{t.enums.years[c.academic_year]}</span>
                <span className="text-xs text-navy-400">{t.enums.semesters[c.semester]}</span>
              </td>
              <td>
                <div className="flex flex-wrap gap-1">
                  <Badge tone="brand">{fmt(t.dashboard.materialsCount, { n: c.materials.length })}</Badge>
                  {pending ? <Badge tone="amber">{fmt(t.dashboard.pendingCount, { n: pending })}</Badge> : null}
                </div>
              </td>
              <td className="text-end">
                <Link href={`/dashboard/teaching/${c.id}`} className="inline-flex items-center gap-1 text-sm font-bold text-brand-700 hover:underline">
                  {t.manage.manageMaterials}
                  <ArrowUpRight className="h-4 w-4 rtl:-scale-x-100" aria-hidden />
                </Link>
              </td>
            </tr>
          );
        })}
      </tbody>
    </Table>
  );

  return (
    <div className="space-y-6">
      <DashHeader title={t.dashboard.teaching} description={t.dashboard.myCourses} />
      {mine.data?.length ? (
        <Panel title={t.dashboard.myCourses}>{renderTable(mine.data as Row[])}</Panel>
      ) : (
        <EmptyState icon={BookMarked} title={t.manage.noTeachingCourses} />
      )}

      {user.isEditor ? (
        <Panel title={t.manage.allCourses}>
          <form className="flex flex-wrap items-center gap-2 border-b border-navy-100 p-4" role="search">
            <input type="hidden" name="all" value="1" />
            <Input name="q" defaultValue={q ?? ""} placeholder={t.common.search} className="max-w-xs" />
            <Select name="department" defaultValue={dep ?? ""} className="max-w-xs">
              <option value="">{t.curricula.allDepartments}</option>
              {departments.map((d) => (
                <option key={d.id} value={d.id}>
                  {pick(locale, d.name_ar, d.name_en)}
                </option>
              ))}
            </Select>
            <Button type="submit" variant="secondary">
              {t.common.search}
            </Button>
          </form>
          {showAll ? (
            all.length ? (
              renderTable(all)
            ) : (
              <p className="px-5 py-8 text-center text-sm text-navy-500">{t.common.noResults}</p>
            )
          ) : (
            <p className="flex items-center gap-2 px-5 py-6 text-sm text-navy-500">
              <FolderOpen className="h-4 w-4" aria-hidden />
              <Link href="/dashboard/teaching?all=1" className="font-bold text-brand-700 hover:underline">
                {t.common.viewAll}
              </Link>
            </p>
          )}
        </Panel>
      ) : null}
    </div>
  );
}
