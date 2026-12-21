"use server";

import { requireUser } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { LOCALE_COOKIE } from "@/lib/i18n";
import { cookies } from "next/headers";
import { ActionError, check, int, oneOf, runAction, str, uuid } from "@/lib/actions";

const ITEM_TYPES = ["resource", "material", "course", "article"] as const;

export async function removeFavorite(formData: FormData) {
  const user = await requireUser("/dashboard/favorites");
  await runAction("/dashboard/favorites", async () => {
    const itemType = oneOf(formData, "item_type", ITEM_TYPES);
    const itemId = uuid(formData, "item_id");
    if (!itemId) throw new ActionError("invalid");
    const supabase = await createClient();
    const { error } = await supabase.from("favorites").delete().eq("user_id", user.id).eq("item_type", itemType).eq("item_id", itemId);
    check(error);
    return { ok: "deleted" };
  });
}

export async function removeRecentView(formData: FormData) {
  const user = await requireUser("/dashboard/history");
  await runAction("/dashboard/history", async () => {
    const itemType = oneOf(formData, "item_type", ITEM_TYPES);
    const itemId = uuid(formData, "item_id");
    if (!itemId) throw new ActionError("invalid");
    const supabase = await createClient();
    const { error } = await supabase.from("recent_views").delete().eq("user_id", user.id).eq("item_type", itemType).eq("item_id", itemId);
    check(error);
    return { ok: "deleted" };
  });
}

export async function clearRecentViews() {
  const user = await requireUser("/dashboard/history");
  await runAction("/dashboard/history", async () => {
    const supabase = await createClient();
    const { error } = await supabase.from("recent_views").delete().eq("user_id", user.id);
    check(error);
    return { ok: "deleted" };
  });
}

export async function updateProfile(formData: FormData) {
  const user = await requireUser("/dashboard/profile");
  await runAction("/dashboard/profile", async () => {
    const fullName = str(formData, "full_name", 120);
    if (!fullName || fullName.length < 2) throw new ActionError("invalid");
    const locale = oneOf(formData, "locale", ["ar", "en"] as const, "ar");
    const supabase = await createClient();
    // role / is_active / email are protected by the protect_profile_fields trigger.
    const { error } = await supabase
      .from("profiles")
      .update({
        full_name: fullName,
        academic_title: str(formData, "academic_title", 80),
        department_id: uuid(formData, "department_id"),
        academic_year: user.isStaff ? null : int(formData, "academic_year", 1, 6),
        student_number: user.isStaff ? null : str(formData, "student_number", 40),
        bio: str(formData, "bio", 1200),
        locale,
      })
      .eq("id", user.id);
    check(error);
    (await cookies()).set(LOCALE_COOKIE, locale, { path: "/", maxAge: 60 * 60 * 24 * 365, sameSite: "lax" });
    return { ok: "saved" };
  });
}
