import type { Metadata } from "next";
import { ScrollText } from "lucide-react";
import { requireRole } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { getI18n } from "@/lib/i18n/server";
import { formatDate, formatNumber, intParam, param } from "@/lib/utils";
import { DashHeader, Panel, Table } from "@/components/dashboard/header";
import { Badge, EmptyState } from "@/components/ui/misc";
import { Input, Select } from "@/components/ui/form";
import { Button } from "@/components/ui/button";
import { Pagination } from "@/components/ui/pagination";

export const metadata: Metadata = { title: "Audit log" };

const PAGE_SIZE = 50;
const ENTITIES = ["resources", "materials", "articles", "courses", "departments", "programs", "categories", "announcements", "profiles", "app_settings", "documents", "auth"];

function tone(action: string): "red" | "green" | "amber" | "brand" | "gray" {
  if (/delete|reject|failed|denied|deactivat/.test(action)) return "red";
  if (/insert|create|invite|approve/.test(action)) return "green";
  if (/role|setting|update/.test(action)) return "amber";
  if (/download|sign/.test(action)) return "brand";
  return "gray";
}

export default async function AuditPage({ searchParams }: PageProps<"/dashboard/audit">) {
  const sp = await searchParams;
  await requireRole(["admin"], "/dashboard/audit");
  const { t, locale } = await getI18n();
  const supabase = await createClient();
  const action = param(sp, "action");
  const entity = ENTITIES.find((e) => e === param(sp, "entity"));
  const page = Math.max(1, intParam(sp, "page") ?? 1);

  let query = supabase
    .from("audit_logs")
    .select("id, actor_id, action, entity_type, entity_id, summary, metadata, ip, created_at", { count: "exact" })
    .order("created_at", { ascending: false })
    .range((page - 1) * PAGE_SIZE, page * PAGE_SIZE - 1);
  if (action) query = query.ilike("action", `%${action.replace(/[%_]/g, "").slice(0, 60)}%`);
  if (entity) query = query.eq("entity_type", entity);
  const { data: rows, count } = await query;

  const actorIds = [...new Set((rows ?? []).map((r) => r.actor_id).filter((x): x is string => Boolean(x)))];
  const { data: actors } = actorIds.length ? await supabase.from("profiles").select("id, full_name, email, role").in("id", actorIds) : { data: [] };
  const actorMap = new Map((actors ?? []).map((a) => [a.id, a]));
  const au = t.manage.audit;

  return (
    <div>
      <DashHeader title={t.dashboard.audit} />
      <Panel>
        <form className="flex flex-wrap items-center gap-2 border-b border-navy-100 p-4" role="search">
          <Input name="action" defaultValue={action ?? ""} placeholder={au.filterAction} className="max-w-xs" dir="ltr" />
          <Select name="entity" defaultValue={entity ?? ""} className="max-w-48" dir="ltr">
            <option value="">{t.common.all}</option>
            {ENTITIES.map((e) => (
              <option key={e} value={e}>
                {e}
              </option>
            ))}
          </Select>
          <Button type="submit" variant="secondary">
            {t.common.search}
          </Button>
          <span className="ms-auto text-sm font-semibold text-navy-500">
            {formatNumber(count ?? 0, locale)} {t.common.results}
          </span>
        </form>
        {!rows?.length ? (
          <EmptyState icon={ScrollText} title={t.common.noResults} className="border-0 shadow-none" />
        ) : (
          <Table>
            <thead>
              <tr>
                <th>{t.common.date}</th>
                <th>{au.action}</th>
                <th>{au.entity}</th>
                <th>{au.actor}</th>
                <th>{t.common.details}</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => {
                const actor = r.actor_id ? actorMap.get(r.actor_id) : null;
                const meta = r.metadata as Record<string, unknown> | null;
                const changed = Array.isArray(meta?.changed) ? (meta!.changed as string[]) : null;
                const transitions = Object.entries(meta ?? {}).filter(([k, v]) => k !== "changed" && v && typeof v === "object" && "to" in (v as object)) as [string, { from: unknown; to: unknown }][];
                return (
                  <tr key={r.id}>
                    <td className="text-xs whitespace-nowrap text-navy-500 tabular-nums">
                      {formatDate(r.created_at, locale, { year: undefined, month: "short", day: "numeric", hour: "2-digit", minute: "2-digit" })}
                    </td>
                    <td>
                      <Badge tone={tone(r.action)}>
                        <span dir="ltr">{r.action}</span>
                      </Badge>
                    </td>
                    <td className="max-w-xs">
                      <p className="line-clamp-1 text-sm font-semibold text-navy-800">{r.summary ?? "—"}</p>
                      <p className="font-mono text-[11px] text-navy-400" dir="ltr">
                        {r.entity_type ?? ""}
                        {r.entity_id ? ` · ${r.entity_id.slice(0, 8)}` : ""}
                      </p>
                    </td>
                    <td className="text-xs">
                      {actor ? (
                        <>
                          <p className="font-bold text-navy-800">{actor.full_name || actor.email}</p>
                          <p className="text-navy-400">{t.enums.roles[actor.role]}</p>
                        </>
                      ) : (
                        <span className="text-navy-400">{au.system}</span>
                      )}
                      {r.ip ? (
                        <p className="font-mono text-[10px] text-navy-300" dir="ltr">
                          {r.ip}
                        </p>
                      ) : null}
                    </td>
                    <td className="max-w-xs text-[11px] text-navy-500" dir="ltr">
                      {transitions.map(([k, v]) => (
                        <p key={k}>
                          <b>{k}</b>: {String(v.from ?? "∅")} → {String(v.to ?? "∅")}
                        </p>
                      ))}
                      {changed && !transitions.length ? <p className="line-clamp-2">{changed.join(", ")}</p> : null}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </Table>
        )}
      </Panel>
      <div className="mt-4">
        <Pagination page={page} pageSize={PAGE_SIZE} total={count ?? 0} basePath="/dashboard/audit" params={sp} labels={{ previous: t.common.previous, next: t.common.next, of: t.common.of }} />
      </div>
    </div>
  );
}
