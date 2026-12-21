import type { Metadata } from "next";
import { DatabaseBackup, Layers, RefreshCw, Sparkles } from "lucide-react";
import { requireRole } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { embeddingConfig, integrationStatus } from "@/lib/env";
import { getI18n } from "@/lib/i18n/server";
import { formatNumber } from "@/lib/utils";
import { DashHeader, Panel } from "@/components/dashboard/header";
import { IntegrationStatus } from "@/components/site/integration-status";
import { Checkbox, Field, Input } from "@/components/ui/form";
import { Alert, Badge, statusTone } from "@/components/ui/misc";
import { SubmitButton } from "@/components/ui/submit-button";
import { embedMissing, reindexStuck, saveSettings } from "./actions";

export const metadata: Metadata = { title: "System" };

export default async function SystemPage() {
  await requireRole(["admin"], "/dashboard/system");
  const { t, locale } = await getI18n();
  const supabase = await createClient();
  const s = t.manage.system;
  const [settingsRes, statsRes] = await Promise.all([supabase.from("app_settings").select("key, value"), supabase.rpc("admin_stats")]);
  const settings = new Map((settingsRes.data ?? []).map((r) => [r.key, r.value]));
  const stats = (statsRes.data ?? {}) as { documents_by_status?: Record<string, number>; chunks?: number; embedded_chunks?: number };
  const byStatus = stats.documents_by_status ?? {};
  const stuck = Number(byStatus.pending ?? 0) + Number(byStatus.failed ?? 0) + Number(byStatus.processing ?? 0);
  const chunks = Number(stats.chunks ?? 0);
  const embedded = Number(stats.embedded_chunks ?? 0);
  const embeddingsOn = embeddingConfig().configured;

  return (
    <div className="space-y-6">
      <DashHeader title={t.dashboard.system} description={s.envHelp} />
      <section>
        <h2 className="mb-3 text-base font-extrabold text-navy-900">{s.integrations}</h2>
        <IntegrationStatus status={integrationStatus()} t={t} />
      </section>

      <div className="grid gap-6 xl:grid-cols-2">
        <Panel title={s.settings}>
          <form action={saveSettings} className="space-y-5 p-5">
            <Checkbox name="require_professor_approval" label={s.requireApproval} defaultChecked={settings.get("require_professor_approval") !== false} />
            <Field label={s.dailyLimit}>
              <Input name="ai_daily_question_limit" type="number" min={0} max={10000} defaultValue={Number(settings.get("ai_daily_question_limit") ?? 60)} className="max-w-40" dir="ltr" />
            </Field>
            <SubmitButton pendingText={t.common.saving}>{t.common.save}</SubmitButton>
          </form>
        </Panel>

        <Panel title={s.indexing}>
          <div className="space-y-5 p-5">
            <div className="flex flex-wrap gap-2">
              {Object.entries(byStatus).map(([k, v]) => (
                <Badge key={k} tone={statusTone[k] ?? "gray"}>
                  {t.enums.indexStatus[k as keyof typeof t.enums.indexStatus] ?? k}: {formatNumber(Number(v), locale)}
                </Badge>
              ))}
              {Object.keys(byStatus).length === 0 ? <span className="text-sm text-navy-500">{t.common.noResults}</span> : null}
            </div>
            <dl className="grid grid-cols-2 gap-4">
              <div className="rounded-2xl bg-navy-50/70 p-4">
                <dt className="flex items-center gap-1.5 text-xs font-bold text-navy-500">
                  <Layers className="h-3.5 w-3.5" aria-hidden />
                  {s.chunks}
                </dt>
                <dd className="mt-1 text-2xl font-extrabold text-navy-900 tabular-nums">{formatNumber(chunks, locale)}</dd>
              </div>
              <div className="rounded-2xl bg-navy-50/70 p-4">
                <dt className="flex items-center gap-1.5 text-xs font-bold text-navy-500">
                  <Sparkles className="h-3.5 w-3.5" aria-hidden />
                  {s.embedded}
                </dt>
                <dd className="mt-1 text-2xl font-extrabold text-navy-900 tabular-nums">
                  {formatNumber(embedded, locale)}
                  {chunks ? <span className="ms-1 text-sm font-bold text-navy-400">({Math.round((embedded / chunks) * 100)}%)</span> : null}
                </dd>
              </div>
            </dl>
            <div className="flex flex-wrap gap-2">
              <form action={reindexStuck}>
                <SubmitButton variant="outline" size="sm" disabled={stuck === 0} pendingText={t.common.processing}>
                  <RefreshCw className="h-4 w-4" aria-hidden />
                  {s.reindexFailed} ({formatNumber(stuck, locale)})
                </SubmitButton>
              </form>
              <form action={embedMissing}>
                <SubmitButton variant="outline" size="sm" disabled={!embeddingsOn || embedded >= chunks} pendingText={t.common.processing}>
                  <Sparkles className="h-4 w-4" aria-hidden />
                  {s.embedMissing}
                </SubmitButton>
              </form>
            </div>
            {!embeddingsOn ? <p className="text-xs leading-6 text-navy-500">{t.dashboard.embeddingsOff}</p> : null}
          </div>
        </Panel>
      </div>

      <Alert tone="brand" icon={DatabaseBackup} title={s.backup}>
        {s.backupText}
      </Alert>
    </div>
  );
}
