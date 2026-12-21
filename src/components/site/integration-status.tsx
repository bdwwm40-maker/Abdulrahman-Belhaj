import { Bot, CircleCheck, CircleX, Database, KeyRound, Network } from "lucide-react";
import type { Dictionary } from "@/lib/i18n";
import type { integrationStatus } from "@/lib/env";
import { cn } from "@/lib/utils";

type Status = ReturnType<typeof integrationStatus>;

function Row({ ok, label, detail, t }: { ok: boolean; label: string; detail?: string; t: Dictionary }) {
  return (
    <div className="flex items-center justify-between gap-4 px-5 py-3.5">
      <div className="min-w-0">
        <p className="text-sm font-bold text-navy-800">{label}</p>
        {detail ? <p className="mt-0.5 truncate font-mono text-xs text-navy-500" dir="ltr">{detail}</p> : null}
      </div>
      <span className={cn("inline-flex shrink-0 items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-bold", ok ? "bg-emerald-50 text-emerald-700" : "bg-amber-50 text-amber-700")}>
        {ok ? <CircleCheck className="h-3.5 w-3.5" aria-hidden /> : <CircleX className="h-3.5 w-3.5" aria-hidden />}
        {ok ? t.manage.system.configured : t.manage.system.notConfigured}
      </span>
    </div>
  );
}

export function IntegrationStatus({ status, t }: { status: Status; t: Dictionary }) {
  const s = t.manage.system;
  return (
    <div className="grid gap-5 md:grid-cols-3">
      <section className="card overflow-hidden">
        <h3 className="flex items-center gap-2 border-b border-navy-50 px-5 py-4 text-sm font-extrabold"><Database className="h-4.5 w-4.5 text-brand-500" aria-hidden />{s.database}</h3>
        <div className="divide-y divide-navy-50">
          <Row t={t} ok={status.supabase.url} label="NEXT_PUBLIC_SUPABASE_URL" />
          <Row t={t} ok={status.supabase.anonKey} label="NEXT_PUBLIC_SUPABASE_ANON_KEY" />
          <Row t={t} ok={status.supabase.serviceRole} label={s.serviceRole} detail="SUPABASE_SERVICE_ROLE_KEY" />
        </div>
      </section>
      <section className="card overflow-hidden">
        <h3 className="flex items-center gap-2 border-b border-navy-50 px-5 py-4 text-sm font-extrabold"><Bot className="h-4.5 w-4.5 text-teal-500" aria-hidden />{s.llm}</h3>
        <div className="divide-y divide-navy-50">
          <Row t={t} ok={status.llm.configured} label={s.provider} detail={status.llm.provider} />
          <Row t={t} ok={Boolean(status.llm.model)} label={s.model} detail={status.llm.model || "—"} />
          <Row t={t} ok={status.llm.configured} label="API key" detail={status.llm.provider === "anthropic" ? "ANTHROPIC_API_KEY" : "OPENAI_COMPATIBLE_*"} />
        </div>
      </section>
      <section className="card overflow-hidden">
        <h3 className="flex items-center gap-2 border-b border-navy-50 px-5 py-4 text-sm font-extrabold"><Network className="h-4.5 w-4.5 text-amber-500" aria-hidden />{s.embeddings}</h3>
        <div className="divide-y divide-navy-50">
          <Row t={t} ok={status.embeddings.configured} label={s.provider} detail={status.embeddings.provider} />
          <Row t={t} ok={Boolean(status.embeddings.model)} label={s.model} detail={status.embeddings.model ? `${status.embeddings.model} · ${status.embeddings.dimensions}d` : "—"} />
        </div>
      </section>
      <p className="flex items-center gap-2 text-xs text-navy-500 md:col-span-3">
        <KeyRound className="h-3.5 w-3.5" aria-hidden />
        {s.envHelp}
      </p>
    </div>
  );
}
