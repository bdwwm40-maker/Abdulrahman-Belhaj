import type { Metadata } from "next";
import { getI18n } from "@/lib/i18n/server";
import { safeNext } from "@/lib/utils";
import { AuthShell } from "@/components/site/auth-shell";
import { LoginForm } from "@/components/site/auth-forms";
import { Alert } from "@/components/ui/misc";

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getI18n();
  return { title: t.auth.loginTitle };
}

export default async function LoginPage({ searchParams }: { searchParams: Promise<{ next?: string; error?: string }> }) {
  const sp = await searchParams;
  const { t } = await getI18n();
  const next = sp.next ? safeNext(sp.next) : undefined;
  return (
    <AuthShell t={t} title={t.auth.loginTitle} subtitle={t.auth.loginSubtitle}>
      {sp.error ? <Alert tone="red" className="mb-5">{t.common.error}</Alert> : null}
      <LoginForm next={next} />
    </AuthShell>
  );
}
