import type { Metadata } from "next";
import Link from "next/link";
import { Newspaper, PenLine } from "lucide-react";
import { requireUser } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { getI18n } from "@/lib/i18n/server";
import { formatDate, formatNumber } from "@/lib/utils";
import { DashHeader, Panel, Table } from "@/components/dashboard/header";
import { Badge, EmptyState, statusTone } from "@/components/ui/misc";
import { LinkButton } from "@/components/ui/button";

export const metadata: Metadata = { title: "My articles" };

export default async function MyArticlesPage() {
  const user = await requireUser("/dashboard/articles");
  const { t, locale } = await getI18n();
  const supabase = await createClient();
  const { data: articles } = await supabase
    .from("articles")
    .select("id, title, slug, category, status, updated_at, published_at, view_count, review_note")
    .eq("author_id", user.id)
    .order("updated_at", { ascending: false })
    .limit(200);

  const newButton = (
    <LinkButton href="/dashboard/articles/new">
      <PenLine className="h-4 w-4" aria-hidden />
      {t.manage.newArticle}
    </LinkButton>
  );

  return (
    <div>
      <DashHeader title={t.dashboard.myArticles} description={t.dashboard.articleWorkflow} actions={newButton} />
      {!articles?.length ? (
        <EmptyState icon={Newspaper} title={t.dashboard.noArticles} action={newButton} />
      ) : (
        <Panel>
          <Table>
            <thead>
              <tr>
                <th>{t.common.title}</th>
                <th>{t.common.category}</th>
                <th>{t.common.status}</th>
                <th>{t.common.updatedOn}</th>
                <th className="text-end">{t.common.views}</th>
              </tr>
            </thead>
            <tbody>
              {articles.map((a) => (
                <tr key={a.id}>
                  <td className="max-w-md">
                    <Link href={`/dashboard/articles/${a.id}`} className="line-clamp-1 font-bold text-navy-900 hover:text-brand-700">
                      {a.title}
                    </Link>
                    {a.status === "rejected" && a.review_note ? <p className="mt-0.5 line-clamp-1 text-xs text-red-600">{a.review_note}</p> : null}
                  </td>
                  <td className="text-navy-600">{t.enums.articleCategories[a.category]}</td>
                  <td>
                    <Badge tone={statusTone[a.status]}>{t.enums.status[a.status]}</Badge>
                  </td>
                  <td className="text-navy-500 tabular-nums">{formatDate(a.published_at ?? a.updated_at, locale)}</td>
                  <td className="text-end text-navy-500 tabular-nums">{formatNumber(a.view_count, locale)}</td>
                </tr>
              ))}
            </tbody>
          </Table>
        </Panel>
      )}
    </div>
  );
}
