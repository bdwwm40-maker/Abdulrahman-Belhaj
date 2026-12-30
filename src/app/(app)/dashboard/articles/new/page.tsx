import type { Metadata } from "next";
import { requireUser } from "@/lib/auth";
import { getI18n } from "@/lib/i18n/server";
import { DashHeader } from "@/components/dashboard/header";
import { ArticleForm } from "@/components/dashboard/article-form";

export const metadata: Metadata = { title: "New article" };

export default async function NewArticlePage() {
  const user = await requireUser("/dashboard/articles/new");
  const { t } = await getI18n();
  return (
    <div>
      <DashHeader title={t.manage.newArticle} />
      <ArticleForm user={user} t={t} />
    </div>
  );
}
