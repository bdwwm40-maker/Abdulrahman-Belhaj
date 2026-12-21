import type { Metadata } from "next";
import { UserPlus, Users } from "lucide-react";
import { requireRole } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { getI18n } from "@/lib/i18n/server";
import { formatDate, formatNumber, intParam, param } from "@/lib/utils";
import { DashHeader, Panel, Table } from "@/components/dashboard/header";
import { ConfirmSubmit } from "@/components/dashboard/confirm-submit";
import { Field, Input, Select } from "@/components/ui/form";
import { Badge, EmptyState } from "@/components/ui/misc";
import { Button } from "@/components/ui/button";
import { SubmitButton } from "@/components/ui/submit-button";
import { Pagination } from "@/components/ui/pagination";
import { changeRole, inviteUser, setActive } from "./actions";

export const metadata: Metadata = { title: "Users" };

const ROLES = ["student", "professor", "librarian", "admin"] as const;
const PAGE_SIZE = 30;

export default async function UsersPage({ searchParams }: PageProps<"/dashboard/users">) {
  const sp = await searchParams;
  const me = await requireRole(["admin"], "/dashboard/users");
  const { t, locale } = await getI18n();
  const supabase = await createClient();
  const q = param(sp, "q");
  const role = ROLES.find((r) => r === param(sp, "role"));
  const state = param(sp, "state");
  const page = Math.max(1, intParam(sp, "page") ?? 1);

  let query = supabase
    .from("profiles")
    .select("id, full_name, email, role, is_active, academic_year, created_at, last_seen_at, academic_title", { count: "exact" })
    .order("created_at", { ascending: false })
    .range((page - 1) * PAGE_SIZE, page * PAGE_SIZE - 1);
  if (role) query = query.eq("role", role);
  if (state === "inactive") query = query.eq("is_active", false);
  if (q) {
    const safe = q.replace(/[%_,()]/g, " ").slice(0, 80);
    query = query.or(`full_name.ilike.%${safe}%,email.ilike.%${safe}%,student_number.ilike.%${safe}%`);
  }
  const { data: rows, count } = await query;
  const returnQs = new URLSearchParams(
    Object.entries({ q, role, state, page: page > 1 ? String(page) : undefined }).filter((e): e is [string, string] => Boolean(e[1])),
  ).toString();

  return (
    <div className="space-y-6">
      <DashHeader title={t.dashboard.users} />
      <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_320px]">
        <Panel>
          <form className="flex flex-wrap items-center gap-2 border-b border-navy-100 p-4" role="search">
            <Input name="q" defaultValue={q ?? ""} placeholder={t.manage.users.search} className="max-w-xs" />
            <Select name="role" defaultValue={role ?? ""} className="max-w-44">
              <option value="">{t.common.all}</option>
              {ROLES.map((r) => (
                <option key={r} value={r}>
                  {t.enums.roles[r]}
                </option>
              ))}
            </Select>
            <Select name="state" defaultValue={state ?? ""} className="max-w-40">
              <option value="">{t.dashboard.allStatuses}</option>
              <option value="inactive">{t.manage.users.inactive}</option>
            </Select>
            <Button type="submit" variant="secondary">
              {t.common.search}
            </Button>
            <span className="ms-auto text-sm font-semibold text-navy-500">
              {formatNumber(count ?? 0, locale)} {t.common.results}
            </span>
          </form>
          {!rows?.length ? (
            <EmptyState icon={Users} title={t.common.noResults} className="border-0 shadow-none" />
          ) : (
            <Table>
              <thead>
                <tr>
                  <th>{t.common.user}</th>
                  <th>{t.common.role}</th>
                  <th>{t.common.status}</th>
                  <th>{t.manage.users.joined}</th>
                  <th>{t.manage.users.lastSeen}</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((u) => {
                  const self = u.id === me.id;
                  return (
                    <tr key={u.id}>
                      <td>
                        <p className="font-bold text-navy-900">{[u.academic_title, u.full_name].filter(Boolean).join(" ") || "—"}</p>
                        <p className="text-xs text-navy-500" dir="ltr">
                          {u.email}
                        </p>
                      </td>
                      <td>
                        {self ? (
                          <Badge tone="navy">{t.enums.roles[u.role]}</Badge>
                        ) : (
                          <form action={changeRole} className="flex items-center gap-1.5">
                            <input type="hidden" name="id" value={u.id} />
                            <input type="hidden" name="return_qs" value={returnQs} />
                            <Select name="role" defaultValue={u.role} className="h-9 w-40 py-0 text-sm" aria-label={t.manage.users.changeRole}>
                              {ROLES.map((r) => (
                                <option key={r} value={r}>
                                  {t.enums.roles[r]}
                                </option>
                              ))}
                            </Select>
                            <ConfirmSubmit message={`${t.manage.users.changeRole}: ${u.full_name || u.email}?`} variant="outline">
                              {t.common.save}
                            </ConfirmSubmit>
                          </form>
                        )}
                      </td>
                      <td>
                        <div className="flex items-center gap-2">
                          <Badge tone={u.is_active ? "green" : "red"}>{u.is_active ? t.manage.users.active : t.manage.users.inactive}</Badge>
                          {!self ? (
                            <form action={setActive}>
                              <input type="hidden" name="id" value={u.id} />
                              <input type="hidden" name="active" value={u.is_active ? "0" : "1"} />
                              <input type="hidden" name="return_qs" value={returnQs} />
                              <ConfirmSubmit message={`${u.is_active ? t.manage.users.deactivate : t.manage.users.activate}: ${u.full_name || u.email}?`} className="h-8 px-2 text-xs">
                                {u.is_active ? t.manage.users.deactivate : t.manage.users.activate}
                              </ConfirmSubmit>
                            </form>
                          ) : null}
                        </div>
                      </td>
                      <td className="text-xs text-navy-500">{formatDate(u.created_at, locale)}</td>
                      <td className="text-xs text-navy-500">{u.last_seen_at ? formatDate(u.last_seen_at, locale) : "—"}</td>
                    </tr>
                  );
                })}
              </tbody>
            </Table>
          )}
        </Panel>
        <div className="space-y-4">
          <Panel title={t.manage.users.invite}>
            <form action={inviteUser} className="space-y-4 p-5">
              <Field label={t.common.email}>
                <Input name="email" type="email" required dir="ltr" autoComplete="off" />
              </Field>
              <Field label={t.common.name} optional optionalText={t.common.optional}>
                <Input name="full_name" maxLength={160} />
              </Field>
              <Field label={t.common.role}>
                <Select name="role" defaultValue="professor">
                  {ROLES.map((r) => (
                    <option key={r} value={r}>
                      {t.enums.roles[r]}
                    </option>
                  ))}
                </Select>
              </Field>
              <SubmitButton pendingText={t.common.saving}>
                <UserPlus className="h-4 w-4" aria-hidden />
                {t.manage.users.invite}
              </SubmitButton>
            </form>
          </Panel>
          <p className="text-xs leading-6 text-navy-500">{t.manage.users.cannotChangeSelf}</p>
          <p className="text-xs leading-6 text-navy-400">{t.dashboard.inviteNote}</p>
        </div>
      </div>
      <Pagination page={page} pageSize={PAGE_SIZE} total={count ?? 0} basePath="/dashboard/users" params={sp} labels={{ previous: t.common.previous, next: t.common.next, of: t.common.of }} />
    </div>
  );
}
