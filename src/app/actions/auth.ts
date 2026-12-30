"use server";

import { redirect } from "next/navigation";
import { headers } from "next/headers";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { allowedEmailDomains, publicEnv } from "@/lib/env";
import { getI18n } from "@/lib/i18n/server";
import { fmt } from "@/lib/i18n";
import { safeNext } from "@/lib/utils";
import { logAudit } from "@/lib/audit";

export type AuthState = { error?: string; message?: string; values?: Record<string, string> };

async function origin() {
  const h = await headers();
  const host = h.get("x-forwarded-host") ?? h.get("host");
  const proto = h.get("x-forwarded-proto") ?? "http";
  return host ? `${proto}://${host}` : publicEnv.siteUrl;
}

const signInSchema = z.object({
  email: z.string().trim().toLowerCase().email().max(254),
  password: z.string().min(1).max(200),
  next: z.string().optional(),
});

export async function signInAction(_prev: AuthState, formData: FormData): Promise<AuthState> {
  const { t } = await getI18n();
  const parsed = signInSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { error: t.auth.invalidCredentials, values: { email: String(formData.get("email") ?? "") } };

  const supabase = await createClient();
  const { data, error } = await supabase.auth.signInWithPassword({
    email: parsed.data.email,
    password: parsed.data.password,
  });
  if (error || !data.user) {
    return { error: t.auth.invalidCredentials, values: { email: parsed.data.email } };
  }

  const { data: profile } = await supabase.from("profiles").select("is_active").eq("id", data.user.id).maybeSingle();
  if (profile && !profile.is_active) {
    await supabase.auth.signOut();
    return { error: t.auth.accountDisabled, values: { email: parsed.data.email } };
  }
  await supabase.from("profiles").update({ last_seen_at: new Date().toISOString() }).eq("id", data.user.id);
  await logAudit({ actorId: data.user.id, action: "auth.sign_in", entityType: "profile", entityId: data.user.id });
  redirect(safeNext(parsed.data.next));
}

const signUpSchema = z
  .object({
    full_name: z.string().trim().min(3).max(120),
    email: z.string().trim().toLowerCase().email().max(254),
    password: z.string().min(8).max(200),
    confirm: z.string(),
    department_id: z.string().uuid().optional().or(z.literal("")),
    academic_year: z.coerce.number().int().min(1).max(6).optional().or(z.literal("")),
    student_number: z.string().trim().max(40).optional(),
  })
  .refine((v) => v.password === v.confirm, { path: ["confirm"] });

export async function signUpAction(_prev: AuthState, formData: FormData): Promise<AuthState> {
  const { t, locale } = await getI18n();
  const raw = Object.fromEntries(formData) as Record<string, string>;
  const values = { full_name: raw.full_name ?? "", email: raw.email ?? "", student_number: raw.student_number ?? "" };
  const parsed = signUpSchema.safeParse(raw);
  if (!parsed.success) {
    const mismatch = parsed.error.issues.some((i) => i.path[0] === "confirm");
    const short = parsed.error.issues.some((i) => i.path[0] === "password");
    return { error: mismatch ? t.auth.passwordMismatch : short ? t.auth.passwordHint : t.common.error, values };
  }

  const domains = allowedEmailDomains();
  const domain = parsed.data.email.split("@")[1] ?? "";
  if (domains.length && !domains.some((d) => domain === d || domain.endsWith(`.${d}`))) {
    return { error: fmt(t.auth.domainNotAllowed, { domains: domains.join("، ") }), values };
  }

  const supabase = await createClient();
  const { data, error } = await supabase.auth.signUp({
    email: parsed.data.email,
    password: parsed.data.password,
    options: {
      emailRedirectTo: `${await origin()}/auth/callback?next=/dashboard`,
      // Only non-privileged profile fields; the role is always "student" (enforced in the DB trigger).
      data: {
        full_name: parsed.data.full_name,
        department_id: parsed.data.department_id || null,
        academic_year: parsed.data.academic_year || null,
        student_number: parsed.data.student_number || null,
        locale,
      },
    },
  });
  if (error) {
    return { error: error.message.includes("registered") ? t.auth.invalidCredentials : t.common.error, values };
  }
  if (data.session) {
    await logAudit({ actorId: data.user?.id ?? null, action: "auth.sign_up", entityType: "profile", entityId: data.user?.id });
    redirect("/dashboard");
  }
  return { message: t.auth.checkEmail };
}

export async function signOutAction() {
  const supabase = await createClient();
  await supabase.auth.signOut();
  redirect("/");
}

export async function requestResetAction(_prev: AuthState, formData: FormData): Promise<AuthState> {
  const { t } = await getI18n();
  const email = z.string().trim().toLowerCase().email().safeParse(formData.get("email"));
  if (email.success) {
    const supabase = await createClient();
    await supabase.auth.resetPasswordForEmail(email.data, {
      redirectTo: `${await origin()}/auth/callback?next=/reset-password`,
    });
  }
  // Same response whether or not the address exists (no account enumeration).
  return { message: t.auth.resetSent };
}

export async function updatePasswordAction(_prev: AuthState, formData: FormData): Promise<AuthState> {
  const { t } = await getI18n();
  const password = String(formData.get("password") ?? "");
  const confirm = String(formData.get("confirm") ?? "");
  if (password.length < 8) return { error: t.auth.passwordHint };
  if (password !== confirm) return { error: t.auth.passwordMismatch };
  const supabase = await createClient();
  const { error } = await supabase.auth.updateUser({ password });
  if (error) return { error: t.common.error };
  return { message: t.auth.passwordUpdated };
}
