"use server";

import { requireRole, STAFF_ROLES } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { ActionError, bool, check, oneOf, req, runAction, str, uuid } from "@/lib/actions";

const PATH = "/dashboard/announcements";

export async function createAnnouncement(formData: FormData) {
  const user = await requireRole(STAFF_ROLES, PATH);
  await runAction(PATH, async () => {
    const supabase = await createClient();
    const courseId = uuid(formData, "course_id");
    if (courseId && !user.isEditor) {
      // Professors announce only for courses they teach.
      const { data } = await supabase.from("courses").select("id").eq("id", courseId).eq("instructor_id", user.id).maybeSingle();
      if (!data) throw new ActionError("forbidden");
    }
    const expires = str(formData, "expires_at", 20);
    let expiresAt: string | null = null;
    if (expires) {
      const d = new Date(`${expires}T23:59:59+02:00`); // end of day, Libya time
      if (Number.isNaN(d.getTime()) || d.getTime() < Date.now()) throw new ActionError("invalid");
      expiresAt = d.toISOString();
    }
    const { error } = await supabase.from("announcements").insert({
      title: req(formData, "title", 200),
      body: str(formData, "body", 4000) ?? "",
      audience: oneOf(formData, "audience", ["all", "students", "staff"] as const, "all"),
      department_id: uuid(formData, "department_id"),
      course_id: courseId,
      is_pinned: user.isEditor ? bool(formData, "is_pinned") : false,
      expires_at: expiresAt,
      author_id: user.id,
      author_display: [user.profile.academic_title, user.profile.full_name].filter(Boolean).join(" ") || null,
    });
    check(error);
    return { ok: "published" };
  });
}

export async function deleteAnnouncement(formData: FormData) {
  await requireRole(STAFF_ROLES, PATH);
  await runAction(PATH, async () => {
    const id = uuid(formData, "id");
    if (!id) throw new ActionError("invalid");
    const supabase = await createClient();
    const { data, error } = await supabase.from("announcements").delete().eq("id", id).select("id");
    check(error);
    if (!data?.length) throw new ActionError("forbidden");
    return { ok: "deleted" };
  });
}
