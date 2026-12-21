import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { z } from "zod";
import { requireRole, STAFF_ROLES } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { getCategories, getDepartments } from "@/lib/data";
import { getI18n } from "@/lib/i18n/server";
import { maxUploadBytes } from "@/lib/env";
import { DashHeader } from "@/components/dashboard/header";
import { ResourceForm } from "@/components/dashboard/resource-form";

export const metadata: Metadata = { title: "Edit resource" };

export default async function EditResourcePage({ params }: PageProps<"/dashboard/library/[id]">) {
  const { id } = await params;
  if (!z.uuid().safeParse(id).success) notFound();
  const user = await requireRole(STAFF_ROLES, `/dashboard/library/${id}`);
  const { t, locale } = await getI18n();
  const supabase = await createClient();
  const { data: resource } = await supabase.from("resources").select("*").eq("id", id).maybeSingle();
  if (!resource || (!user.isEditor && resource.submitted_by !== user.id)) notFound();
  const [categories, departments, docRes] = await Promise.all([
    getCategories(),
    getDepartments(),
    resource.document_id
      ? supabase.from("documents").select("id, file_name, index_status").eq("id", resource.document_id).maybeSingle()
      : Promise.resolve({ data: null }),
  ]);
  return (
    <div>
      <DashHeader title={t.manage.editResource} />
      <ResourceForm
        resource={resource}
        document={docRes.data}
        categories={categories}
        departments={departments}
        user={user}
        t={t}
        locale={locale}
        maxMb={Math.round(maxUploadBytes() / 1024 / 1024)}
      />
    </div>
  );
}
