import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { z } from "zod";
import { requireUser } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { getI18n } from "@/lib/i18n/server";
import { DashHeader } from "@/components/dashboard/header";
import { ArticleForm } from "@/components/dashboard/article-form";

export const metadata: Metadata = { title: "Edit article" };

export default async function EditArticlePage({ params }: PageProps<"/dashboard/articles/[id]">) {
  const { id } = await params;
  if (!z.uuid().safeParse(id).success) notFound();
  const user = await requireUser(`/dashboard/articles/${id}`);
  const { t } = await getI18n();
  const supabase = await createClient();
  // RLS: authors see their own articles, editors see all.
  const { data: article } = await supabase.from("articles").select("*").eq("id", id).maybeSingle();
  if (!article || (!user.isEditor && article.author_id !== user.id)) notFound();
  return (
    <div>
      <DashHeader title={t.manage.editArticle} description={article.author_display ?? undefined} />
      <ArticleForm article={article} user={user} t={t} />
    </div>
  );
}
