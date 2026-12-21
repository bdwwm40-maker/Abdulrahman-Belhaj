import type { Metadata } from "next";
import { Megaphone, Pin, Trash2 } from "lucide-react";
import { requireRole, STAFF_ROLES } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { getDepartments } from "@/lib/data";
import { getI18n } from "@/lib/i18n/server";
import { pick } from "@/lib/i18n";
import { formatDate } from "@/lib/utils";
import { DashHeader, Panel } from "@/components/dashboard/header";
import { ConfirmSubmit } from "@/components/dashboard/confirm-submit";
import { Checkbox, Field, Input, Select, Textarea } from "@/components/ui/form";
import { Badge, EmptyState } from "@/components/ui/misc";
import { SubmitButton } from "@/components/ui/submit-button";
import { createAnnouncement, deleteAnnouncement } from "./actions";

export const metadata: Metadata = { title: "Announcements" };

export default async function AnnouncementsPage() {
  const user = await requireRole(STAFF_ROLES, "/dashboard/announcements");
  const { t, locale } = await getI18n();
  const supabase = await createClient();
  const departments = await getDepartments();

  let listQuery = supabase
    .from("announcements")
    .select("id, title, body, audience, is_pinned, published_at, expires_at, author_display, author_id, course_id, courses(code)")
    .order("published_at", { ascending: false })
    .limit(100);
  if (!user.isAdmin) listQuery = listQuery.eq("author_id", user.id);
  let coursesQuery = supabase.from("courses").select("id, code, name_ar, name_en").order("code").limit(400);
  if (!user.isEditor) coursesQuery = coursesQuery.eq("instructor_id", user.id);
  const [{ data: items }, { data: courses }] = await Promise.all([listQuery, coursesQuery]);
  const today = new Date().toISOString().slice(0, 10);

  return (
    <div>
      <DashHeader title={t.dashboard.announcements} />
      <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_400px]">
        <div>
          {!items?.length ? (
            <EmptyState icon={Megaphone} title={t.dashboard.noAnnouncements} />
          ) : (
            <Panel>
              <ul className="divide-y divide-navy-100">
                {items.map((a) => {
                  const expired = a.expires_at && new Date(a.expires_at) < new Date();
                  return (
                    <li key={a.id} className="flex items-start gap-3 px-5 py-4">
                      <span className={`grid h-10 w-10 shrink-0 place-items-center rounded-xl ${a.is_pinned ? "bg-amber-50 text-amber-600" : "bg-teal-50 text-teal-600"}`}>
                        {a.is_pinned ? <Pin className="h-4 w-4" aria-hidden /> : <Megaphone className="h-4 w-4 rtl:-scale-x-100" aria-hidden />}
                      </span>
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <p className="font-bold text-navy-900">{a.title}</p>
                          <Badge tone="gray">{t.enums.audience[a.audience]}</Badge>
                          {a.courses ? <Badge tone="brand">{(a.courses as { code: string }).code}</Badge> : null}
                          {expired ? <Badge tone="red">{t.dashboard.expired}</Badge> : null}
                        </div>
                        {a.body ? <p className="mt-1 line-clamp-3 text-sm leading-6 whitespace-pre-line text-navy-600">{a.body}</p> : null}
                        <p className="mt-1.5 text-xs text-navy-400">
                          {formatDate(a.published_at, locale)}
                          {a.author_display ? ` · ${a.author_display}` : ""}
                          {a.expires_at ? ` · ${t.manage.expiresAt}: ${formatDate(a.expires_at, locale)}` : ""}
                        </p>
                      </div>
                      {a.author_id === user.id || user.isAdmin ? (
                        <form action={deleteAnnouncement}>
                          <input type="hidden" name="id" value={a.id} />
                          <ConfirmSubmit message={t.common.confirmDelete} size="icon" className="text-red-600 hover:bg-red-50" aria-label={t.common.delete} title={t.common.delete}>
                            <Trash2 className="h-4 w-4" aria-hidden />
                          </ConfirmSubmit>
                        </form>
                      ) : null}
                    </li>
                  );
                })}
              </ul>
            </Panel>
          )}
        </div>
        <Panel title={t.manage.newAnnouncement}>
          <form action={createAnnouncement} className="space-y-4 p-5">
            <Field label={t.common.title}>
              <Input name="title" required maxLength={200} />
            </Field>
            <Field label={t.common.details} optional optionalText={t.common.optional}>
              <Textarea name="body" rows={5} maxLength={4000} />
            </Field>
            <Field label={t.manage.audience}>
              <Select name="audience" defaultValue="all">
                {(["all", "students", "staff"] as const).map((x) => (
                  <option key={x} value={x}>
                    {t.enums.audience[x]}
                  </option>
                ))}
              </Select>
            </Field>
            <Field label={t.common.department} optional optionalText={t.common.optional}>
              <Select name="department_id" defaultValue="">
                <option value="">{t.curricula.allDepartments}</option>
                {departments.map((d) => (
                  <option key={d.id} value={d.id}>
                    {pick(locale, d.name_ar, d.name_en)}
                  </option>
                ))}
              </Select>
            </Field>
            <Field label={t.manage.scopeCourse} optional optionalText={t.common.optional}>
              <Select name="course_id" defaultValue="">
                <option value="">—</option>
                {(courses ?? []).map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.code} · {pick(locale, c.name_ar, c.name_en)}
                  </option>
                ))}
              </Select>
            </Field>
            <Field label={t.manage.expiresAt} optional optionalText={t.common.optional}>
              <Input name="expires_at" type="date" min={today} dir="ltr" />
            </Field>
            {user.isEditor ? <Checkbox name="is_pinned" label={t.manage.pinned} /> : null}
            <SubmitButton pendingText={t.common.saving}>
              <Megaphone className="h-4 w-4 rtl:-scale-x-100" aria-hidden />
              {t.common.submit}
            </SubmitButton>
          </form>
        </Panel>
      </div>
    </div>
  );
}
