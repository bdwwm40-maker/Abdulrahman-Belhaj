"use server";

import { requireRole, EDITOR_ROLES } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { ICON_NAMES } from "@/components/ui/dynamic-icon";
import { ActionError, bool, check, hexColor, int, oneOf, req, runAction, str, uuid } from "@/lib/actions";

function slugOf(formData: FormData): string {
  const s = req(formData, "slug", 80).toLowerCase();
  if (!/^[a-z0-9-]{2,80}$/.test(s)) throw new ActionError("invalid");
  return s;
}

function iconOf(formData: FormData, fallback: string): string {
  const s = str(formData, "icon", 40);
  return s && ICON_NAMES.includes(s) ? s : fallback;
}

const path = (tab: string) => `/dashboard/structure?tab=${tab}`;

async function remove(table: "departments" | "programs" | "courses" | "categories", formData: FormData) {
  const id = uuid(formData, "id");
  if (!id) throw new ActionError("invalid");
  const supabase = await createClient();
  const { data, error } = await supabase.from(table).delete().eq("id", id).select("id");
  check(error);
  if (!data?.length) throw new ActionError("forbidden");
  return { ok: "deleted" };
}

/* ------------------------------- departments ------------------------------ */

export async function saveDepartment(formData: FormData) {
  await requireRole(["admin"]);
  await runAction(path("departments"), async () => {
    const id = uuid(formData, "id");
    const row = {
      slug: slugOf(formData),
      name_ar: req(formData, "name_ar", 160),
      name_en: req(formData, "name_en", 160),
      description_ar: str(formData, "description_ar", 3000),
      description_en: str(formData, "description_en", 3000),
      icon: iconOf(formData, "stethoscope"),
      color: hexColor(formData, "color", "#1E6FD9"),
      head_name: str(formData, "head_name", 160),
      sort_order: int(formData, "sort_order", -1000, 1000) ?? 0,
    };
    const supabase = await createClient();
    const { error } = id ? await supabase.from("departments").update(row).eq("id", id) : await supabase.from("departments").insert(row);
    check(error);
    return { ok: id ? "saved" : "created" };
  });
}

export async function deleteDepartment(formData: FormData) {
  await requireRole(["admin"]);
  await runAction(path("departments"), () => remove("departments", formData));
}

/* -------------------------------- programs -------------------------------- */

export async function saveProgram(formData: FormData) {
  await requireRole(["admin"]);
  await runAction(path("programs"), async () => {
    const id = uuid(formData, "id");
    const departmentId = uuid(formData, "department_id");
    if (!departmentId) throw new ActionError("invalid");
    const row = {
      department_id: departmentId,
      slug: slugOf(formData),
      name_ar: req(formData, "name_ar", 160),
      name_en: req(formData, "name_en", 160),
      degree: oneOf(formData, "degree", ["diploma", "bachelor", "master", "doctorate"] as const, "bachelor"),
      duration_years: int(formData, "duration_years", 1, 7) ?? 4,
      description_ar: str(formData, "description_ar", 3000),
      description_en: str(formData, "description_en", 3000),
      sort_order: int(formData, "sort_order", -1000, 1000) ?? 0,
    };
    const supabase = await createClient();
    const { error } = id ? await supabase.from("programs").update(row).eq("id", id) : await supabase.from("programs").insert(row);
    check(error);
    return { ok: id ? "saved" : "created" };
  });
}

export async function deleteProgram(formData: FormData) {
  await requireRole(["admin"]);
  await runAction(path("programs"), () => remove("programs", formData));
}

/* --------------------------------- courses -------------------------------- */

export async function saveCourse(formData: FormData) {
  await requireRole(["admin"]);
  await runAction(path("courses"), async () => {
    const id = uuid(formData, "id");
    const departmentId = uuid(formData, "department_id");
    if (!departmentId) throw new ActionError("invalid");
    const code = req(formData, "code", 20).toUpperCase().replace(/\s+/g, " ");
    if (!/^[A-Z0-9][A-Z0-9 \-]{1,19}$/.test(code)) throw new ActionError("invalid");
    const supabase = await createClient();

    const instructorId = uuid(formData, "instructor_id");
    let instructorName = str(formData, "instructor_name", 160);
    if (instructorId) {
      const { data: prof } = await supabase.from("profiles").select("full_name, academic_title, role").eq("id", instructorId).maybeSingle();
      if (!prof || prof.role === "student") throw new ActionError("invalid");
      instructorName = instructorName ?? ([prof.academic_title, prof.full_name].filter(Boolean).join(" ") || null);
    }

    const row = {
      department_id: departmentId,
      program_id: uuid(formData, "program_id"),
      code,
      name_ar: req(formData, "name_ar", 200),
      name_en: req(formData, "name_en", 200),
      description_ar: str(formData, "description_ar", 4000),
      description_en: str(formData, "description_en", 4000),
      academic_year: int(formData, "academic_year", 1, 6) ?? 1,
      semester: int(formData, "semester", 1, 3) ?? 1,
      credit_hours: int(formData, "credit_hours", 0, 12),
      instructor_id: instructorId,
      instructor_name: instructorName,
      is_active: bool(formData, "is_active"),
    };
    const { error } = id ? await supabase.from("courses").update(row).eq("id", id) : await supabase.from("courses").insert(row);
    check(error);
    return { ok: id ? "saved" : "created" };
  });
}

export async function deleteCourse(formData: FormData) {
  await requireRole(["admin"]);
  await runAction(path("courses"), () => remove("courses", formData));
}

/* ------------------------------- categories ------------------------------- */

export async function saveCategory(formData: FormData) {
  await requireRole(EDITOR_ROLES);
  await runAction(path("categories"), async () => {
    const id = uuid(formData, "id");
    const row = {
      slug: slugOf(formData),
      name_ar: req(formData, "name_ar", 160),
      name_en: req(formData, "name_en", 160),
      description_ar: str(formData, "description_ar", 2000),
      icon: iconOf(formData, "book-open"),
      color: hexColor(formData, "color", "#0B4F8A"),
      sort_order: int(formData, "sort_order", -1000, 1000) ?? 0,
    };
    const supabase = await createClient();
    const { error } = id ? await supabase.from("categories").update(row).eq("id", id) : await supabase.from("categories").insert(row);
    check(error);
    return { ok: id ? "saved" : "created" };
  });
}

export async function deleteCategory(formData: FormData) {
  await requireRole(EDITOR_ROLES);
  await runAction(path("categories"), () => remove("categories", formData));
}
