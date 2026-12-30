"use server";

import { requireRole } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient, hasAdminClient } from "@/lib/supabase/admin";
import { publicEnv } from "@/lib/env";
import { logAudit } from "@/lib/audit";
import { ActionError, bool, check, oneOf, req, runAction, str, uuid } from "@/lib/actions";

const ROLES = ["student", "professor", "librarian", "admin"] as const;

function back(formData: FormData) {
  const qs = str(formData, "return_qs", 300);
  return qs && /^[\w=&%.+-]*$/.test(qs) ? `/dashboard/users?${qs}` : "/dashboard/users";
}

export async function changeRole(formData: FormData) {
  const admin = await requireRole(["admin"]);
  await runAction(back(formData), async () => {
    const id = uuid(formData, "id");
    if (!id) throw new ActionError("invalid");
    if (id === admin.id) throw new ActionError("self");
    const role = oneOf(formData, "role", ROLES);
    const supabase = await createClient();
    // Admin-only by RLS + protect_profile_fields; the audit trigger records the change.
    const { data, error } = await supabase.from("profiles").update({ role }).eq("id", id).select("id");
    check(error);
    if (!data?.length) throw new ActionError("not_found");
    return { ok: "role_changed" };
  });
}

export async function setActive(formData: FormData) {
  const admin = await requireRole(["admin"]);
  await runAction(back(formData), async () => {
    const id = uuid(formData, "id");
    if (!id) throw new ActionError("invalid");
    if (id === admin.id) throw new ActionError("self");
    const active = bool(formData, "active");
    const supabase = await createClient();
    const { data, error } = await supabase.from("profiles").update({ is_active: active }).eq("id", id).select("id");
    check(error);
    if (!data?.length) throw new ActionError("not_found");
    if (hasAdminClient()) {
      // Inactive profiles are already refused by getSessionUser and the role
      // helpers; banning also stops the account from refreshing its tokens.
      await createAdminClient()
        .auth.admin.updateUserById(id, { ban_duration: active ? "none" : "876000h" })
        .catch(() => undefined);
    }
    return { ok: active ? "activated" : "deactivated" };
  });
}

export async function inviteUser(formData: FormData) {
  const admin = await requireRole(["admin"]);
  await runAction("/dashboard/users", async () => {
    if (!hasAdminClient()) throw new ActionError("invite_failed");
    const email = req(formData, "email", 200).toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw new ActionError("invalid");
    const role = oneOf(formData, "role", ROLES, "student");
    const fullName = str(formData, "full_name", 160) ?? "";
    const service = createAdminClient();
    const { data, error } = await service.auth.admin.inviteUserByEmail(email, {
      data: { full_name: fullName },
      redirectTo: `${publicEnv.siteUrl}/auth/callback?next=/reset-password`,
    });
    if (error || !data.user) {
      console.error("[invite]", error?.message);
      throw new ActionError("invite_failed");
    }
    if (role !== "student") {
      const { error: roleError } = await service.from("profiles").update({ role }).eq("id", data.user.id);
      check(roleError);
    }
    await logAudit({ actorId: admin.id, action: "user.invite", entityType: "profiles", entityId: data.user.id, summary: `${email} (${role})` });
    return { ok: "invited" };
  });
}
