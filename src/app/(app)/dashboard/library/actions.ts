"use server";

import { requireRole, STAFF_ROLES } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { ACCESS_LEVELS, RESOURCE_KINDS } from "@/lib/data";
import {
  ActionError,
  bool,
  check,
  httpUrl,
  int,
  lines,
  list,
  oneOf,
  releaseDocument,
  removeImage,
  req,
  runAction,
  str,
  uuid,
  verifyDocument,
  verifyImagePath,
} from "@/lib/actions";

const STATUSES = ["draft", "pending", "approved", "rejected", "archived"] as const;

/**
 * Create / update a library resource. Professors submit for review (the
 * resource workflow trigger forces status = pending and strips featuring);
 * librarians and administrators publish directly.
 */
export async function saveResource(formData: FormData) {
  const user = await requireRole(STAFF_ROLES, "/dashboard/library");
  const id = uuid(formData, "id");
  await runAction(id ? `/dashboard/library/${id}` : "/dashboard/library/new", async () => {
    const supabase = await createClient();
    let before: { document_id: string | null; cover_path: string | null } | null = null;
    if (id) {
      const { data } = await supabase.from("resources").select("document_id, cover_path").eq("id", id).maybeSingle();
      if (!data) throw new ActionError("not_found");
      before = data;
    }

    const documentInput = uuid(formData, "document_id");
    const documentId = documentInput === before?.document_id ? documentInput : await verifyDocument(supabase, documentInput, "library");
    const coverInput = str(formData, "cover_path", 300);
    const cover = coverInput === before?.cover_path ? coverInput : await verifyImagePath(user.id, "covers", coverInput);
    const externalUrl = httpUrl(formData, "external_url");
    const accessLevel = oneOf(formData, "access_level", ACCESS_LEVELS, "read_online");
    if (accessLevel === "external" && !externalUrl) throw new ActionError("invalid");

    const requested = user.isEditor ? oneOf(formData, "status", STATUSES, "approved") : bool(formData, "draft") ? "draft" : "pending";

    const row = {
      kind: oneOf(formData, "kind", RESOURCE_KINDS, "book"),
      title: req(formData, "title", 400),
      title_en: str(formData, "title_en", 400),
      subtitle: str(formData, "subtitle", 400),
      authors: lines(formData, "authors", 20, 160),
      category_id: uuid(formData, "category_id"),
      department_id: uuid(formData, "department_id"),
      publication_year: int(formData, "publication_year", 1500, 2100),
      publisher: str(formData, "publisher", 200),
      edition: str(formData, "edition", 60),
      isbn: str(formData, "isbn", 40),
      doi: str(formData, "doi", 200),
      language: oneOf(formData, "language", ["ar", "en", "fr", "multi", "other"] as const, "ar"),
      page_count: int(formData, "page_count", 1, 100000),
      description: str(formData, "description", 6000),
      keywords: list(formData, "keywords", 30, 60),
      cover_path: cover,
      document_id: documentId,
      external_url: externalUrl,
      access_level: accessLevel,
      license: str(formData, "license", 200),
      copyright_holder: str(formData, "copyright_holder", 200),
      copyright_notes: str(formData, "copyright_notes", 2000),
      status: requested,
      is_featured: user.isEditor ? bool(formData, "is_featured") : false,
      review_note: user.isEditor ? str(formData, "review_note", 1000) : undefined,
    };

    let savedId = id;
    let status: string = requested;
    if (id) {
      const { data, error } = await supabase.from("resources").update(row).eq("id", id).select("id, status");
      check(error);
      if (!data?.length) throw new ActionError("forbidden");
      status = data[0].status;
      if (before?.document_id && before.document_id !== documentId) await releaseDocument(before.document_id);
      if (before?.cover_path && before.cover_path !== cover) await removeImage("covers", before.cover_path);
    } else {
      const { data, error } = await supabase.from("resources").insert(row).select("id, status").single();
      check(error);
      savedId = data!.id;
      status = data!.status;
    }
    return { ok: status === "pending" ? "submitted" : status === "approved" ? "published" : "saved", path: `/dashboard/library/${savedId}` };
  });
}

export async function deleteResource(formData: FormData) {
  await requireRole(STAFF_ROLES, "/dashboard/library");
  await runAction("/dashboard/library", async () => {
    const id = uuid(formData, "id");
    if (!id) throw new ActionError("invalid");
    const supabase = await createClient();
    const { data, error } = await supabase.from("resources").delete().eq("id", id).select("id, document_id, cover_path");
    check(error);
    if (!data?.length) throw new ActionError("forbidden");
    await releaseDocument(data[0].document_id);
    await removeImage("covers", data[0].cover_path);
    return { ok: "deleted", path: "/dashboard/library" };
  });
}
