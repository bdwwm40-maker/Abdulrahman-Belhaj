"use server";

import { requireRole, EDITOR_ROLES } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { ActionError, check, oneOf, runAction, str, uuid } from "@/lib/actions";

const TYPES = ["resources", "materials", "articles"] as const;

/** Approve or reject a pending submission (editors only; RLS + triggers enforce it too). */
export async function reviewSubmission(formData: FormData) {
  await requireRole(EDITOR_ROLES, "/dashboard/approvals");
  const type = oneOf(formData, "type", TYPES, "resources");
  const path = `/dashboard/approvals?tab=${type}`;
  await runAction(path, async () => {
    const id = uuid(formData, "id");
    if (!id) throw new ActionError("invalid");
    const decision = oneOf(formData, "decision", ["approve", "reject"] as const);
    const note = str(formData, "review_note", 1000);
    const status = decision === "approve" ? "approved" : "rejected";
    const supabase = await createClient();
    const { data, error } = await supabase
      .from(type)
      .update({ status, review_note: note })
      .eq("id", id)
      .eq("status", "pending")
      .select("id");
    check(error);
    if (!data?.length) throw new ActionError("not_found");
    return { ok: decision === "approve" ? "approved" : "rejected" };
  });
}
