"use server";

import { requireUser } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { ARTICLE_CATEGORIES } from "@/lib/data";
import {
  ActionError,
  check,
  latinSlug,
  lines,
  list,
  oneOf,
  removeImage,
  req,
  runAction,
  str,
  uuid,
  verifyImagePath,
} from "@/lib/actions";

/**
 * Create or update an article. Authors can only save drafts or submit for
 * review; the article workflow trigger enforces this even if the form is
 * tampered with. Editors may publish directly.
 */
export async function saveArticle(formData: FormData) {
  const user = await requireUser("/dashboard/articles");
  const id = uuid(formData, "id");
  const back = id ? `/dashboard/articles/${id}` : "/dashboard/articles/new";
  await runAction(back, async () => {
    const supabase = await createClient();
    const intent = oneOf(formData, "intent", ["draft", "submit", "publish", "reject"] as const, "draft");
    if ((intent === "publish" || intent === "reject") && !user.isEditor) throw new ActionError("forbidden");
    const title = req(formData, "title", 300);
    const body = str(formData, "body", 100_000) ?? "";
    if (intent !== "draft" && body.length < 50) throw new ActionError("invalid");

    let existing: { cover_path: string | null; author_id: string | null; status: string; slug: string } | null = null;
    if (id) {
      const { data } = await supabase.from("articles").select("cover_path, author_id, status, slug").eq("id", id).maybeSingle();
      if (!data) throw new ActionError("not_found");
      existing = data;
    }

    const coverInput = str(formData, "cover_path", 300);
    const cover = coverInput === existing?.cover_path ? coverInput : await verifyImagePath(user.id, "article-media", coverInput);
    const slugInput = str(formData, "slug", 80);
    const status = intent === "publish" ? "approved" : intent === "reject" ? "rejected" : intent === "submit" ? "pending" : "draft";

    const row = {
      title,
      slug: slugInput ? latinSlug(slugInput, "article") : existing?.slug ?? latinSlug(title, "article"),
      excerpt: str(formData, "excerpt", 500),
      body,
      category: oneOf(formData, "category", ARTICLE_CATEGORIES, "awareness"),
      language: oneOf(formData, "language", ["ar", "en"] as const, "ar"),
      tags: list(formData, "tags", 12, 40),
      references_text: lines(formData, "references_text", 60, 600).join("\n") || null,
      cover_path: cover,
      status: status as "draft" | "pending" | "approved" | "rejected",
      review_note: user.isEditor ? str(formData, "review_note", 1000) : undefined,
    };

    let savedId = id;
    if (id) {
      const { data, error } = await supabase.from("articles").update(row).eq("id", id).select("id");
      check(error);
      if (!data?.length) throw new ActionError("forbidden");
      if (existing?.cover_path && existing.cover_path !== cover) await removeImage("article-media", existing.cover_path);
    } else {
      const display = [user.profile.academic_title, user.profile.full_name].filter(Boolean).join(" ") || null;
      const { data, error } = await supabase
        .from("articles")
        .insert({ ...row, author_id: user.id, author_display: display })
        .select("id")
        .single();
      check(error);
      savedId = data!.id;
    }
    const ok = intent === "publish" ? "published" : intent === "reject" ? "rejected" : intent === "submit" ? "submitted" : "saved";
    return { ok, path: `/dashboard/articles/${savedId}` };
  });
}

export async function deleteArticle(formData: FormData) {
  await requireUser("/dashboard/articles");
  await runAction("/dashboard/articles", async () => {
    const id = uuid(formData, "id");
    if (!id) throw new ActionError("invalid");
    const supabase = await createClient();
    const { data, error } = await supabase.from("articles").delete().eq("id", id).select("id, cover_path");
    check(error);
    if (!data?.length) throw new ActionError("forbidden");
    await removeImage("article-media", data[0].cover_path);
    return { ok: "deleted", path: "/dashboard/articles" };
  });
}
