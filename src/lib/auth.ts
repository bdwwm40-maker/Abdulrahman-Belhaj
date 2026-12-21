import "server-only";
import { cache } from "react";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { isSupabaseConfigured } from "@/lib/env";
import type { Database } from "@/lib/database.types";

export type Role = Database["public"]["Enums"]["user_role"];
export type Profile = Database["public"]["Tables"]["profiles"]["Row"];

export type SessionUser = {
  id: string;
  email: string;
  profile: Profile;
  role: Role;
  isStaff: boolean; // professor, librarian, admin
  isEditor: boolean; // librarian, admin
  isAdmin: boolean;
};

export const STAFF_ROLES: Role[] = ["professor", "librarian", "admin"];
export const EDITOR_ROLES: Role[] = ["librarian", "admin"];

/**
 * The signed-in user with their profile, or null. Deduplicated per request.
 * Identity is verified by Supabase Auth (JWT validation), and the profile is
 * read through RLS so a user can only ever see their own row here.
 */
export const getSessionUser = cache(async (): Promise<SessionUser | null> => {
  if (!isSupabaseConfigured()) return null;
  const supabase = await createClient();
  const { data, error } = await supabase.auth.getClaims();
  const sub = data?.claims?.sub;
  if (error || !sub) return null;

  const { data: profile } = await supabase.from("profiles").select("*").eq("id", sub).maybeSingle();
  if (!profile || !profile.is_active) return null;

  const role = profile.role;
  return {
    id: sub,
    email: profile.email ?? (typeof data.claims.email === "string" ? data.claims.email : ""),
    profile,
    role,
    isStaff: STAFF_ROLES.includes(role),
    isEditor: EDITOR_ROLES.includes(role),
    isAdmin: role === "admin",
  };
});

export async function requireUser(next?: string): Promise<SessionUser> {
  const user = await getSessionUser();
  if (!user) redirect(next ? `/login?next=${encodeURIComponent(next)}` : "/login");
  return user;
}

export async function requireRole(roles: Role[], next?: string): Promise<SessionUser> {
  const user = await requireUser(next);
  if (!roles.includes(user.role)) redirect("/dashboard?denied=1");
  return user;
}

export function hasRole(user: SessionUser | null, roles: Role[]): boolean {
  return Boolean(user && roles.includes(user.role));
}
