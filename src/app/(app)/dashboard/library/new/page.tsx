import type { Metadata } from "next";
import { requireRole, STAFF_ROLES } from "@/lib/auth";
import { getCategories, getDepartments } from "@/lib/data";
import { getI18n } from "@/lib/i18n/server";
import { maxUploadBytes } from "@/lib/env";
import { DashHeader } from "@/components/dashboard/header";
import { ResourceForm } from "@/components/dashboard/resource-form";

export const metadata: Metadata = { title: "New resource" };

export default async function NewResourcePage() {
  const user = await requireRole(STAFF_ROLES, "/dashboard/library/new");
  const { t, locale } = await getI18n();
  const [categories, departments] = await Promise.all([getCategories(), getDepartments()]);
  return (
    <div>
      <DashHeader title={t.manage.newResource} />
      <ResourceForm categories={categories} departments={departments} user={user} t={t} locale={locale} maxMb={Math.round(maxUploadBytes() / 1024 / 1024)} />
    </div>
  );
}
