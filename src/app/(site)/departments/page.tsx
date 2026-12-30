import type { Metadata } from "next";
import { Building2 } from "lucide-react";
import { getI18n } from "@/lib/i18n/server";
import { createClient } from "@/lib/supabase/server";
import { getDepartments } from "@/lib/data";
import { PageHero } from "@/components/ui/misc";
import { DepartmentCard } from "@/components/library/cards";

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getI18n();
  return { title: t.departments.title, description: t.departments.subtitle };
}

export default async function DepartmentsPage() {
  const { t, locale } = await getI18n();
  const departments = await getDepartments();
  const supabase = await createClient();
  const { data } = await supabase.from("courses").select("department_id").eq("is_active", true);
  const counts = new Map<string, number>();
  for (const c of data ?? []) counts.set(c.department_id, (counts.get(c.department_id) ?? 0) + 1);

  return (
    <>
      <PageHero icon={Building2} kicker={t.meta.facultyName} title={t.departments.title} subtitle={t.departments.subtitle} />
      <div className="container-page py-12">
        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {departments.map((d) => (
            <DepartmentCard key={d.id} department={d} courseCount={counts.get(d.id) ?? 0} t={t} locale={locale} />
          ))}
        </div>
      </div>
    </>
  );
}
