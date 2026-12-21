import type { Metadata } from "next";
import { Settings2, Terminal } from "lucide-react";
import { getI18n } from "@/lib/i18n/server";
import { integrationStatus, isSupabaseConfigured } from "@/lib/env";
import { getSessionUser } from "@/lib/auth";
import { PageHero, Alert } from "@/components/ui/misc";
import { IntegrationStatus } from "@/components/site/integration-status";
import { LinkButton } from "@/components/ui/button";

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getI18n();
  return { title: t.setup.title, robots: { index: false } };
}

export default async function SetupPage() {
  const { t } = await getI18n();
  const configured = isSupabaseConfigured();
  const user = configured ? await getSessionUser() : null;
  // Once the platform is configured, only administrators see the detailed status.
  const showDetails = !configured || Boolean(user?.isAdmin);

  return (
    <>
      <PageHero icon={Settings2} title={t.setup.title} subtitle={configured ? t.manage.system.integrations : t.setup.subtitle} />
      <div className="container-page space-y-8 py-12">
        {!configured ? (
          <section className="card p-6 sm:p-8">
            <h2 className="flex items-center gap-2 text-lg font-extrabold">
              <Terminal className="h-5 w-5 text-brand-500" aria-hidden />
              {t.setup.stepsTitle}
            </h2>
            <ol className="mt-5 space-y-3">
              {t.setup.steps.map((step, i) => (
                <li key={i} className="flex gap-3 text-sm leading-7 text-navy-700">
                  <span className="grid h-7 w-7 shrink-0 place-items-center rounded-lg bg-navy-900 text-xs font-bold text-white">{i + 1}</span>
                  <span>
                    {step.split(/(`[^`]+`)/).map((part, j) =>
                      part.startsWith("`") ? (
                        <code key={j} className="rounded bg-navy-50 px-1.5 py-0.5 font-mono text-[13px] text-navy-800" dir="ltr">{part.slice(1, -1)}</code>
                      ) : (
                        <span key={j}>{part}</span>
                      ),
                    )}
                  </span>
                </li>
              ))}
            </ol>
          </section>
        ) : null}

        {showDetails ? (
          <section>
            <h2 className="mb-4 text-lg font-extrabold">{t.setup.statusTitle}</h2>
            <IntegrationStatus status={integrationStatus()} t={t} />
          </section>
        ) : (
          <Alert tone="green">{t.manage.system.configured}</Alert>
        )}

        {configured ? <LinkButton href={user?.isAdmin ? "/dashboard/system" : "/"} variant="outline">{t.common.back}</LinkButton> : null}
      </div>
    </>
  );
}
