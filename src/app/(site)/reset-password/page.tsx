import type { Metadata } from "next";
import { getI18n } from "@/lib/i18n/server";
import { requireUser } from "@/lib/auth";
import { AuthShell } from "@/components/site/auth-shell";
import { ResetPasswordForm } from "@/components/site/auth-forms";

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getI18n();
  return { title: t.auth.updatePassword };
}

export default async function ResetPasswordPage() {
  await requireUser("/reset-password");
  const { t } = await getI18n();
  return (
    <AuthShell t={t} title={t.auth.updatePassword}>
      <ResetPasswordForm />
    </AuthShell>
  );
}
