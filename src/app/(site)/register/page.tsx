import type { Metadata } from "next";
import { getI18n } from "@/lib/i18n/server";
import { pick } from "@/lib/i18n";
import { getDepartments } from "@/lib/data";
import { AuthShell } from "@/components/site/auth-shell";
import { RegisterForm } from "@/components/site/auth-forms";

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getI18n();
  return { title: t.auth.registerTitle };
}

export default async function RegisterPage() {
  const { t, locale } = await getI18n();
  const departments = (await getDepartments()).map((d) => ({ id: d.id, name: pick(locale, d.name_ar, d.name_en) }));
  return (
    <AuthShell t={t} title={t.auth.registerTitle} subtitle={t.auth.registerSubtitle}>
      <RegisterForm departments={departments} />
    </AuthShell>
  );
}
