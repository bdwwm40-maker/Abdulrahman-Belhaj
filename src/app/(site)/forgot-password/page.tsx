import type { Metadata } from "next";
import { getI18n } from "@/lib/i18n/server";
import { AuthShell } from "@/components/site/auth-shell";
import { ForgotForm } from "@/components/site/auth-forms";

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getI18n();
  return { title: t.auth.resetTitle };
}

export default async function ForgotPasswordPage() {
  const { t } = await getI18n();
  return (
    <AuthShell t={t} title={t.auth.resetTitle} subtitle={t.auth.resetText}>
      <ForgotForm />
    </AuthShell>
  );
}
