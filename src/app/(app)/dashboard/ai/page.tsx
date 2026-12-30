import type { Metadata } from "next";
import { Activity, AlertTriangle, BadgeCheck, Coins, MessagesSquare, ShieldCheck, Users } from "lucide-react";
import { requireRole } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { llmConfig } from "@/lib/env";
import { getI18n } from "@/lib/i18n/server";
import { formatDate, formatNumber } from "@/lib/utils";
import { DashHeader, Panel, Table } from "@/components/dashboard/header";
import { Alert, Badge, StatCard } from "@/components/ui/misc";

export const metadata: Metadata = { title: "AI usage" };

/** The last `n` calendar days in Libya, oldest first, as YYYY-MM-DD. */
function lastDays(n: number): string[] {
  const fmtDay = new Intl.DateTimeFormat("en-CA", { timeZone: "Africa/Tripoli" });
  const now = Date.now();
  return Array.from({ length: n }, (_, i) => fmtDay.format(new Date(now - (n - 1 - i) * 86_400_000)));
}

export default async function AiUsagePage() {
  await requireRole(["admin"], "/dashboard/ai");
  const { t, locale } = await getI18n();
  const supabase = await createClient();
  const a = t.manage.ai;
  const [dailyRes, recentRes] = await Promise.all([supabase.rpc("ai_usage_daily", { p_days: 30 }), supabase.rpc("ai_usage_recent", { p_limit: 50 })]);
  // A continuous 30-day window (Libya calendar days) so the chart keeps its scale on quiet days.
  const byDay = new Map((dailyRes.data ?? []).map((d) => [String(d.day), d]));
  const daily = lastDays(30).map(
    (day) => byDay.get(day) ?? { day, questions: 0, users: 0, input_tokens: 0, output_tokens: 0, errors: 0, grounded: 0 },
  );
  const recent = recentRes.data ?? [];
  const llm = llmConfig();

  const sum = (k: "questions" | "users" | "input_tokens" | "output_tokens" | "errors" | "grounded") => daily.reduce((acc, d) => acc + Number(d[k] ?? 0), 0);
  const totals = { questions: sum("questions"), input: sum("input_tokens"), output: sum("output_tokens"), errors: sum("errors"), grounded: sum("grounded") };
  const answered = recent.length;
  const groundedPct = totals.questions ? Math.round((totals.grounded / Math.max(totals.questions, 1)) * 100) : 0;
  const latencies = recent.map((r) => r.latency_ms).filter((x): x is number => typeof x === "number" && x > 0).sort((x, y) => x - y);
  const p50 = latencies.length ? latencies[Math.floor(latencies.length / 2)] : null;
  const max = Math.max(1, ...daily.map((d) => Number(d.questions)));

  return (
    <div className="space-y-6">
      <DashHeader title={t.dashboard.aiUsage} description={a.privacyNote} />
      {!llm.configured ? (
        <Alert tone="amber" icon={AlertTriangle} title={t.assistant.notConfiguredTitle}>
          {t.assistant.notConfiguredAdmin}
        </Alert>
      ) : (
        <Alert tone="teal" icon={ShieldCheck}>
          {t.manage.system.provider}: <b>{llm.provider}</b> · {t.manage.system.model}: <b dir="ltr">{llm.model}</b>
        </Alert>
      )}
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard icon={MessagesSquare} tone="brand" label={`${a.questions} (30)`} value={formatNumber(totals.questions, locale)} />
        <StatCard icon={BadgeCheck} tone="teal" label={a.grounded} value={`${formatNumber(groundedPct, locale)}%`} hint={formatNumber(totals.grounded, locale)} />
        <StatCard icon={Coins} tone="navy" label={`${a.tokensIn} / ${a.tokensOut}`} value={`${formatNumber(totals.input, locale)}`} hint={formatNumber(totals.output, locale)} />
        <StatCard icon={Activity} tone="amber" label={a.latency} value={p50 ? `${(p50 / 1000).toFixed(1)}s` : "—"} hint={`${a.errors}: ${formatNumber(totals.errors, locale)}`} />
      </div>

      <Panel title={a.daily}>
        {totals.questions === 0 ? (
          <p className="px-5 py-10 text-center text-sm text-navy-500">{t.common.noResults}</p>
        ) : (
          <div className="px-5 pt-6 pb-4">
            <div className="flex h-48 items-end gap-1.5" role="img" aria-label={a.daily}>
              {daily.map((d) => {
                const h = Number(d.questions) ? Math.max(4, Math.round((Number(d.questions) / max) * 100)) : 1.5;
                return (
                  <div key={String(d.day)} className="group relative flex h-full flex-1 flex-col justify-end">
                    <div className="w-full rounded-t-md bg-gradient-to-t from-brand-600 to-teal-400 transition group-hover:from-navy-800 group-hover:to-brand-500" style={{ height: `${h}%` }} />
                    <span className="pointer-events-none absolute bottom-full left-1/2 z-10 mb-1 -translate-x-1/2 rounded-lg bg-navy-900 px-2 py-1 text-[11px] font-bold whitespace-nowrap text-white opacity-0 shadow group-hover:opacity-100">
                      {formatDate(String(d.day), locale, { year: undefined, day: "numeric", month: "short" })} · {formatNumber(Number(d.questions), locale)} · <Users className="inline h-3 w-3" aria-hidden /> {formatNumber(Number(d.users), locale)}
                    </span>
                  </div>
                );
              })}
            </div>
            <div className="mt-2 flex justify-between text-[11px] font-semibold text-navy-400">
              <span>{formatDate(String(daily[0].day), locale, { year: undefined, day: "numeric", month: "short" })}</span>
              <span>{formatDate(String(daily[daily.length - 1].day), locale, { year: undefined, day: "numeric", month: "short" })}</span>
            </div>
          </div>
        )}
      </Panel>

      <Panel title={`${a.recent} (${answered})`}>
        {recent.length === 0 ? (
          <p className="px-5 py-10 text-center text-sm text-navy-500">{t.common.noResults}</p>
        ) : (
          <Table>
            <thead>
              <tr>
                <th>{t.common.date}</th>
                <th>{t.common.user}</th>
                <th>{t.manage.system.model}</th>
                <th className="text-end">{a.tokensIn}</th>
                <th className="text-end">{a.tokensOut}</th>
                <th className="text-end">{a.latency}</th>
                <th>{a.sources}</th>
              </tr>
            </thead>
            <tbody>
              {recent.map((r, i) => (
                <tr key={`${r.conversation_id}-${i}`}>
                  <td className="text-xs whitespace-nowrap text-navy-500">{formatDate(r.created_at, locale, { year: undefined, month: "short", day: "numeric", hour: "2-digit", minute: "2-digit" })}</td>
                  <td>
                    <p className="text-sm font-bold text-navy-800">{r.user_name || "—"}</p>
                    <p className="text-xs text-navy-400">{t.enums.roles[r.user_role]}</p>
                  </td>
                  <td className="text-xs text-navy-600" dir="ltr">
                    {r.provider ?? "—"} {r.model ? `· ${r.model}` : ""}
                  </td>
                  <td className="text-end text-xs tabular-nums">{r.input_tokens != null ? formatNumber(r.input_tokens, locale) : "—"}</td>
                  <td className="text-end text-xs tabular-nums">{r.output_tokens != null ? formatNumber(r.output_tokens, locale) : "—"}</td>
                  <td className="text-end text-xs tabular-nums">{r.latency_ms ? `${(r.latency_ms / 1000).toFixed(1)}s` : "—"}</td>
                  <td>
                    <div className="flex flex-wrap gap-1">
                      {r.error ? <Badge tone="red">{r.error}</Badge> : r.grounded ? <Badge tone="green">{a.grounded}</Badge> : <Badge tone="gray">{t.dashboard.generalKnowledge}</Badge>}
                      <Badge tone="brand">{formatNumber(r.source_count ?? 0, locale)}</Badge>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </Table>
        )}
      </Panel>
    </div>
  );
}
