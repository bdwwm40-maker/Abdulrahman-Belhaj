"use client";

import Link from "next/link";
import { useActionState } from "react";
import { CircleCheck, TriangleAlert } from "lucide-react";
import {
  requestResetAction,
  signInAction,
  signUpAction,
  updatePasswordAction,
  type AuthState,
} from "@/app/actions/auth";
import { useI18n } from "@/lib/i18n/client";
import { Field, Input, Select } from "@/components/ui/form";
import { SubmitButton } from "@/components/ui/submit-button";
import { Alert } from "@/components/ui/misc";

function Feedback({ state }: { state: AuthState }) {
  if (state.error) return <Alert tone="red" icon={TriangleAlert}>{state.error}</Alert>;
  if (state.message) return <Alert tone="green" icon={CircleCheck}>{state.message}</Alert>;
  return null;
}

export function LoginForm({ next }: { next?: string }) {
  const { t } = useI18n();
  const [state, action] = useActionState(signInAction, {});
  return (
    <form action={action} className="space-y-5" noValidate>
      <Feedback state={state} />
      {next ? <input type="hidden" name="next" value={next} /> : null}
      <Field label={t.auth.email} htmlFor="email">
        <Input id="email" name="email" type="email" autoComplete="email" required dir="ltr" defaultValue={state.values?.email} />
      </Field>
      <Field label={t.auth.password} htmlFor="password">
        <Input id="password" name="password" type="password" autoComplete="current-password" required dir="ltr" />
      </Field>
      <div className="flex justify-end">
        <Link href="/forgot-password" className="text-sm font-bold text-brand-600 hover:underline">{t.auth.forgot}</Link>
      </div>
      <SubmitButton className="w-full" size="lg" pendingText={t.common.loading}>{t.auth.signIn}</SubmitButton>
      <p className="text-center text-sm text-navy-500">
        {t.auth.noAccount}{" "}
        <Link href={next ? `/register?next=${encodeURIComponent(next)}` : "/register"} className="font-bold text-brand-600 hover:underline">{t.auth.signUp}</Link>
      </p>
    </form>
  );
}

export function RegisterForm({ departments }: { departments: { id: string; name: string }[] }) {
  const { t } = useI18n();
  const [state, action] = useActionState(signUpAction, {});
  if (state.message) {
    return (
      <div className="space-y-5">
        <Feedback state={state} />
        <Link href="/login" className="block text-center text-sm font-bold text-brand-600 hover:underline">{t.auth.signIn}</Link>
      </div>
    );
  }
  return (
    <form action={action} className="space-y-4" noValidate>
      <Feedback state={state} />
      <Field label={t.auth.fullName} htmlFor="full_name">
        <Input id="full_name" name="full_name" autoComplete="name" required minLength={3} defaultValue={state.values?.full_name} />
      </Field>
      <Field label={t.auth.email} htmlFor="email">
        <Input id="email" name="email" type="email" autoComplete="email" required dir="ltr" defaultValue={state.values?.email} />
      </Field>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label={t.auth.department} htmlFor="department_id" optional optionalText={t.common.optional}>
          <Select id="department_id" name="department_id" defaultValue="">
            <option value="">—</option>
            {departments.map((d) => (
              <option key={d.id} value={d.id}>{d.name}</option>
            ))}
          </Select>
        </Field>
        <Field label={t.auth.academicYear} htmlFor="academic_year" optional optionalText={t.common.optional}>
          <Select id="academic_year" name="academic_year" defaultValue="">
            <option value="">—</option>
            {[1, 2, 3, 4, 5, 6].map((y) => (
              <option key={y} value={y}>{t.enums.years[y]}</option>
            ))}
          </Select>
        </Field>
      </div>
      <Field label={t.auth.studentNumber} htmlFor="student_number" optional optionalText={t.common.optional}>
        <Input id="student_number" name="student_number" dir="ltr" defaultValue={state.values?.student_number} />
      </Field>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label={t.auth.password} htmlFor="password" hint={t.auth.passwordHint}>
          <Input id="password" name="password" type="password" autoComplete="new-password" required minLength={8} dir="ltr" />
        </Field>
        <Field label={t.auth.confirmPassword} htmlFor="confirm">
          <Input id="confirm" name="confirm" type="password" autoComplete="new-password" required minLength={8} dir="ltr" />
        </Field>
      </div>
      <p className="rounded-xl bg-navy-50 px-3 py-2.5 text-xs leading-6 text-navy-600">{t.auth.staffNote}</p>
      <SubmitButton className="w-full" size="lg" pendingText={t.common.loading}>{t.auth.signUp}</SubmitButton>
      <p className="text-center text-sm text-navy-500">
        {t.auth.haveAccount}{" "}
        <Link href="/login" className="font-bold text-brand-600 hover:underline">{t.auth.signIn}</Link>
      </p>
    </form>
  );
}

export function ForgotForm() {
  const { t } = useI18n();
  const [state, action] = useActionState(requestResetAction, {});
  return (
    <form action={action} className="space-y-5">
      <Feedback state={state} />
      <Field label={t.auth.email} htmlFor="email">
        <Input id="email" name="email" type="email" autoComplete="email" required dir="ltr" />
      </Field>
      <SubmitButton className="w-full" size="lg" pendingText={t.common.loading}>{t.auth.resetSend}</SubmitButton>
      <p className="text-center text-sm">
        <Link href="/login" className="font-bold text-brand-600 hover:underline">{t.auth.signIn}</Link>
      </p>
    </form>
  );
}

export function ResetPasswordForm() {
  const { t } = useI18n();
  const [state, action] = useActionState(updatePasswordAction, {});
  return (
    <form action={action} className="space-y-5">
      <Feedback state={state} />
      <Field label={t.auth.newPassword} htmlFor="password" hint={t.auth.passwordHint}>
        <Input id="password" name="password" type="password" autoComplete="new-password" required minLength={8} dir="ltr" />
      </Field>
      <Field label={t.auth.confirmPassword} htmlFor="confirm">
        <Input id="confirm" name="confirm" type="password" autoComplete="new-password" required minLength={8} dir="ltr" />
      </Field>
      <SubmitButton className="w-full" size="lg" pendingText={t.common.saving}>{t.auth.updatePassword}</SubmitButton>
      {state.message ? (
        <p className="text-center text-sm">
          <Link href="/dashboard" className="font-bold text-brand-600 hover:underline">{t.nav.dashboard}</Link>
        </p>
      ) : null}
    </form>
  );
}
