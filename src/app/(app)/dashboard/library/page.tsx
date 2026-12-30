import type { Metadata } from "next";
import Link from "next/link";
import { BookPlus, Library } from "lucide-react";
import { requireRole, STAFF_ROLES } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { RESOURCE_KINDS } from "@/lib/data";
import { getI18n } from "@/lib/i18n/server";
import { fmt } from "@/lib/i18n";
import { formatDate, formatNumber, intParam, param } from "@/lib/utils";
import { DashHeader, Panel, Table } from "@/components/dashboard/header";
import { Badge, EmptyState, statusTone } from "@/components/ui/misc";
import { Input, Select } from "@/components/ui/form";
import { Button, LinkButton } from "@/components/ui/button";
import { Pagination } from "@/components/ui/pagination";
import { BookCover } from "@/components/library/book-cover";

export const metadata: Metadata = { title: "Library management" };

const PAGE_SIZE = 25;
const STATUSES = ["draft", "pending", "approved", "rejected", "archived"] as const;

export default async function LibraryManagePage({ searchParams }: PageProps<"/dashboard/library">) {
  const sp = await searchParams;
  const user = await requireRole(STAFF_ROLES, "/dashboard/library");
  const { t, locale } = await getI18n();
  const supabase = await createClient();
  const q = param(sp, "q");
  const status = STATUSES.find((s) => s === param(sp, "status"));
  const kind = RESOURCE_KINDS.find((k) => k === param(sp, "kind"));
  const page = Math.max(1, intParam(sp, "page") ?? 1);

  let query = supabase
    .from("resources")
    .select("id, title, title_en, authors, kind, status, access_level, cover_path, document_id, external_url, view_count, download_count, updated_at, documents(index_status)", { count: "exact" })
    .order("updated_at", { ascending: false })
    .range((page - 1) * PAGE_SIZE, page * PAGE_SIZE - 1);
  if (!user.isEditor) query = query.eq("submitted_by", user.id);
  if (status) query = query.eq("status", status);
  if (kind) query = query.eq("kind", kind);
  if (q) {
    const safe = q.replace(/[%_,()]/g, " ").slice(0, 80);
    query = query.or(`title.ilike.%${safe}%,title_en.ilike.%${safe}%,isbn.ilike.%${safe}%`);
  }
  const { data: rows, count } = await query;

  return (
    <div>
      <DashHeader
        title={user.isEditor ? t.dashboard.libraryManage : t.dashboard.mySubmissions}
        description={user.isEditor ? undefined : t.library.pendingReview}
        actions={
          <LinkButton href="/dashboard/library/new">
            <BookPlus className="h-4 w-4" aria-hidden />
            {t.manage.newResource}
          </LinkButton>
        }
      />
      <Panel>
        <form className="flex flex-wrap items-center gap-2 border-b border-navy-100 p-4" role="search">
          <Input name="q" defaultValue={q ?? ""} placeholder={t.common.search} className="max-w-xs" />
          <Select name="status" defaultValue={status ?? ""} className="max-w-44">
            <option value="">{t.dashboard.allStatuses}</option>
            {STATUSES.map((s) => (
              <option key={s} value={s}>
                {t.enums.status[s]}
              </option>
            ))}
          </Select>
          <Select name="kind" defaultValue={kind ?? ""} className="max-w-44">
            <option value="">{t.common.all}</option>
            {RESOURCE_KINDS.map((k) => (
              <option key={k} value={k}>
                {t.enums.resourceKinds[k]}
              </option>
            ))}
          </Select>
          <Button type="submit" variant="secondary">
            {t.common.search}
          </Button>
          <span className="ms-auto text-sm font-semibold text-navy-500">{fmt(t.library.resultsCount, { count: formatNumber(count ?? 0, locale) })}</span>
        </form>
        {!rows?.length ? (
          <EmptyState icon={Library} title={t.dashboard.noResourcesYet} className="border-0 shadow-none" />
        ) : (
          <Table>
            <thead>
              <tr>
                <th>{t.common.title}</th>
                <th>{t.common.type}</th>
                <th>{t.common.status}</th>
                <th>{t.dashboard.fileStatus}</th>
                <th className="text-end">{t.common.views}</th>
                <th>{t.common.updatedOn}</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => {
                const doc = r.documents as { index_status: keyof typeof t.enums.indexStatus } | null;
                return (
                  <tr key={r.id}>
                    <td className="max-w-md">
                      <div className="flex items-center gap-3">
                        <BookCover className="w-9 shrink-0" size="sm" title={r.title} coverPath={r.cover_path} />
                        <div className="min-w-0">
                          <Link href={`/dashboard/library/${r.id}`} className="line-clamp-1 font-bold text-navy-900 hover:text-brand-700">
                            {locale === "en" && r.title_en ? r.title_en : r.title}
                          </Link>
                          <p className="line-clamp-1 text-xs text-navy-500">{r.authors?.join("، ")}</p>
                        </div>
                      </div>
                    </td>
                    <td className="text-navy-600">
                      {t.enums.resourceKinds[r.kind]}
                      <p className="text-xs text-navy-400">{t.enums.accessLevels[r.access_level]}</p>
                    </td>
                    <td>
                      <Badge tone={statusTone[r.status]}>{t.enums.status[r.status]}</Badge>
                    </td>
                    <td>
                      {doc ? (
                        <Badge tone={statusTone[doc.index_status] ?? "gray"}>{t.enums.indexStatus[doc.index_status]}</Badge>
                      ) : r.external_url ? (
                        <Badge tone="teal">{t.common.externalLink}</Badge>
                      ) : (
                        <span className="text-xs text-navy-400">{t.dashboard.noFile}</span>
                      )}
                    </td>
                    <td className="text-end text-xs text-navy-500 tabular-nums">
                      {formatNumber(r.view_count, locale)}
                      <span className="block text-navy-400">↓ {formatNumber(r.download_count, locale)}</span>
                    </td>
                    <td className="text-xs text-navy-500">{formatDate(r.updated_at, locale)}</td>
                  </tr>
                );
              })}
            </tbody>
          </Table>
        )}
      </Panel>
      <div className="mt-4">
        <Pagination page={page} pageSize={PAGE_SIZE} total={count ?? 0} basePath="/dashboard/library" params={sp} labels={{ previous: t.common.previous, next: t.common.next, of: t.common.of }} />
      </div>
    </div>
  );
}
