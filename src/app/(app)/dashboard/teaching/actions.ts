"use server";

import { requireRole, STAFF_ROLES } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { MATERIAL_TYPES } from "@/lib/data";
import {
  ActionError,
  bool,
  check,
  httpUrl,
  int,
  oneOf,
  releaseDocument,
  req,
  runAction,
  str,
  uuid,
  verifyDocument,
} from "@/lib/actions";

function coursePath(courseId: string) {
  return `/dashboard/teaching/${courseId}`;
}

function courseIdOf(formData: FormData): string {
  const id = uuid(formData, "course_id");
  if (!id) throw new ActionError("invalid");
  return id;
}

/** Instructors may edit the descriptive fields; structure is admin-only (trigger enforced). */
export async function updateCourseInfo(formData: FormData) {
  await requireRole(STAFF_ROLES);
  const courseId = courseIdOf(formData);
  await runAction(coursePath(courseId), async () => {
    const supabase = await createClient();
    const { data, error } = await supabase
      .from("courses")
      .update({
        description_ar: str(formData, "description_ar", 4000),
        description_en: str(formData, "description_en", 4000),
      })
      .eq("id", courseId)
      .select("id");
    check(error);
    if (!data?.length) throw new ActionError("forbidden");
    return { ok: "saved" };
  });
}

export async function saveMaterial(formData: FormData) {
  await requireRole(STAFF_ROLES);
  const courseId = courseIdOf(formData);
  await runAction(coursePath(courseId), async () => {
    const supabase = await createClient();
    const id = uuid(formData, "id");
    const documentId = await verifyDocument(supabase, uuid(formData, "document_id"), "materials");
    const externalUrl = httpUrl(formData, "external_url");
    if (!documentId && !externalUrl) throw new ActionError("invalid");
    const draft = bool(formData, "draft");

    const row = {
      course_id: courseId,
      title: req(formData, "title", 300),
      description: str(formData, "description", 2000),
      material_type: oneOf(formData, "material_type", MATERIAL_TYPES, "lecture"),
      week_number: int(formData, "week_number", 1, 30),
      document_id: documentId,
      external_url: externalUrl,
      allow_download: bool(formData, "allow_download"),
      visibility: oneOf(formData, "visibility", ["students", "staff"] as const, "students"),
      // The workflow trigger downgrades this to 'pending' when approval is required.
      status: (draft ? "draft" : "approved") as "draft" | "approved",
    };

    if (id) {
      const { data: before } = await supabase.from("materials").select("document_id").eq("id", id).maybeSingle();
      if (!before) throw new ActionError("not_found");
      const { data, error } = await supabase.from("materials").update(row).eq("id", id).select("id, status");
      check(error);
      if (!data?.length) throw new ActionError("forbidden");
      if (before.document_id && before.document_id !== documentId) await releaseDocument(before.document_id);
      return { ok: data[0].status === "pending" ? "submitted" : "saved" };
    }
    const { data, error } = await supabase.from("materials").insert(row).select("id, status").single();
    check(error);
    return { ok: data!.status === "pending" ? "submitted" : data!.status === "approved" ? "published" : "saved" };
  });
}

export async function archiveMaterial(formData: FormData) {
  await requireRole(STAFF_ROLES);
  const courseId = courseIdOf(formData);
  await runAction(coursePath(courseId), async () => {
    const id = uuid(formData, "id");
    if (!id) throw new ActionError("invalid");
    const supabase = await createClient();
    const { data, error } = await supabase.from("materials").update({ status: "archived" }).eq("id", id).select("id");
    check(error);
    if (!data?.length) throw new ActionError("forbidden");
    return { ok: "saved" };
  });
}

export async function deleteMaterial(formData: FormData) {
  await requireRole(STAFF_ROLES);
  const courseId = courseIdOf(formData);
  await runAction(coursePath(courseId), async () => {
    const id = uuid(formData, "id");
    if (!id) throw new ActionError("invalid");
    const supabase = await createClient();
    const { data, error } = await supabase.from("materials").delete().eq("id", id).select("id, document_id");
    check(error);
    if (!data?.length) throw new ActionError("forbidden");
    await releaseDocument(data[0].document_id);
    return { ok: "deleted" };
  });
}

export async function linkReference(formData: FormData) {
  await requireRole(STAFF_ROLES);
  const courseId = courseIdOf(formData);
  await runAction(coursePath(courseId), async () => {
    const resourceId = uuid(formData, "resource_id");
    if (!resourceId) throw new ActionError("invalid");
    const supabase = await createClient();
    const { error } = await supabase
      .from("course_references")
      .upsert({ course_id: courseId, resource_id: resourceId, is_required: bool(formData, "is_required") });
    check(error);
    return { ok: "linked" };
  });
}

export async function unlinkReference(formData: FormData) {
  await requireRole(STAFF_ROLES);
  const courseId = courseIdOf(formData);
  await runAction(coursePath(courseId), async () => {
    const resourceId = uuid(formData, "resource_id");
    if (!resourceId) throw new ActionError("invalid");
    const supabase = await createClient();
    const { data, error } = await supabase.from("course_references").delete().eq("course_id", courseId).eq("resource_id", resourceId).select("course_id");
    check(error);
    if (!data?.length) throw new ActionError("forbidden");
    return { ok: "unlinked" };
  });
}
