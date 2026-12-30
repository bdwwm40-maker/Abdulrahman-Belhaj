import type { Metadata } from "next";
import { KeyRound, Mail, ShieldCheck } from "lucide-react";
import { requireUser } from "@/lib/auth";
import { getDepartments } from "@/lib/data";
import { getI18n } from "@/lib/i18n/server";
import { pick } from "@/lib/i18n";
import { formatDate } from "@/lib/utils";
import { DashHeader, Panel } from "@/components/dashboard/header";
import { Field, Input, Select, Textarea } from "@/components/ui/form";
import { Badge } from "@/components/ui/misc";
import { LinkButton } from "@/components/ui/button";
import { SubmitButton } from "@/components/ui/submit-button";
import { updateProfile } from "../actions";

export const metadata: Metadata = { title: "Profile" };

export default async function ProfilePage() {
  const user = await requireUser("/dashboard/profile");
  const { t, locale } = await getI18n();
  const departments = await getDepartments();
  const p = user.profile;

  return (
    <div>
      <DashHeader title={t.dashboard.profile} />
      <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_320px]">
        <Panel>
          <form action={updateProfile} className="grid gap-5 p-6 sm:grid-cols-2">
            <Field label={t.auth.fullName} htmlFor="full_name" className="sm:col-span-2">
              <Input id="full_name" name="full_name" defaultValue={p.full_name} required minLength={2} maxLength={120} autoComplete="name" />
            </Field>
            <Field label={t.dashboard.academicTitle} htmlFor="academic_title" optional optionalText={t.common.optional}>
              <Input id="academic_title" name="academic_title" defaultValue={p.academic_title ?? ""} maxLength={80} placeholder={locale === "ar" ? "د. / أ. / م." : "Dr. / Prof."} />
            </Field>
            <Field label={t.auth.department} htmlFor="department_id" optional optionalText={t.common.optional}>
              <Select id="department_id" name="department_id" defaultValue={p.department_id ?? ""}>
                <option value="">{t.common.notSpecified}</option>
                {departments.map((d) => (
                  <option key={d.id} value={d.id}>
                    {pick(locale, d.name_ar, d.name_en)}
                  </option>
                ))}
              </Select>
            </Field>
            {!user.isStaff ? (
              <>
                <Field label={t.auth.academicYear} htmlFor="academic_year" optional optionalText={t.common.optional}>
                  <Select id="academic_year" name="academic_year" defaultValue={p.academic_year?.toString() ?? ""}>
                    <option value="">{t.common.notSpecified}</option>
                    {[1, 2, 3, 4, 5, 6].map((y) => (
                      <option key={y} value={y}>
                        {t.enums.years[y]}
                      </option>
                    ))}
                  </Select>
                </Field>
                <Field label={t.auth.studentNumber} htmlFor="student_number" optional optionalText={t.common.optional}>
                  <Input id="student_number" name="student_number" defaultValue={p.student_number ?? ""} maxLength={40} dir="ltr" inputMode="numeric" />
                </Field>
              </>
            ) : null}
            <Field label={t.dashboard.preferredLanguage} htmlFor="locale">
              <Select id="locale" name="locale" defaultValue={p.locale}>
                <option value="ar">العربية</option>
                <option value="en">English</option>
              </Select>
            </Field>
            <Field label={t.dashboard.bio} htmlFor="bio" optional optionalText={t.common.optional} className="sm:col-span-2">
              <Textarea id="bio" name="bio" rows={4} maxLength={1200} defaultValue={p.bio ?? ""} />
            </Field>
            <div className="sm:col-span-2">
              <SubmitButton pendingText={t.common.saving}>{t.common.save}</SubmitButton>
            </div>
          </form>
        </Panel>
        <div className="space-y-4">
          <Panel>
            <dl className="space-y-4 p-5 text-sm">
              <div>
                <dt className="flex items-center gap-1.5 text-xs font-bold text-navy-400">
                  <Mail className="h-3.5 w-3.5" aria-hidden />
                  {t.common.email}
                </dt>
                <dd className="mt-1 font-semibold break-all text-navy-800" dir="ltr">
                  {user.email}
                </dd>
              </div>
              <div>
                <dt className="flex items-center gap-1.5 text-xs font-bold text-navy-400">
                  <ShieldCheck className="h-3.5 w-3.5" aria-hidden />
                  {t.common.role}
                </dt>
                <dd className="mt-1">
                  <Badge tone={user.isAdmin ? "navy" : user.isStaff ? "teal" : "brand"}>{t.enums.roles[user.role]}</Badge>
                </dd>
              </div>
              <div>
                <dt className="text-xs font-bold text-navy-400">{t.manage.users.joined}</dt>
                <dd className="mt-1 font-semibold text-navy-800">{formatDate(p.created_at, locale)}</dd>
              </div>
            </dl>
          </Panel>
          <LinkButton href="/reset-password" variant="outline" className="w-full">
            <KeyRound className="h-4 w-4" aria-hidden />
            {t.dashboard.changePassword}
          </LinkButton>
          {!user.isStaff ? <p className="text-xs leading-6 text-navy-500">{t.auth.staffNote}</p> : null}
        </div>
      </div>
    </div>
  );
}
