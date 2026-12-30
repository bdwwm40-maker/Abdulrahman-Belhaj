import type { Metadata } from "next";
import Link from "next/link";
import { Check, ClipboardCheck, ExternalLink, Eye, X } from "lucide-react";
import { requireRole, EDITOR_ROLES } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { getI18n } from "@/lib/i18n/server";
import type { Dictionary } from "@/lib/i18n";
import { cn, formatDate, param } from "@/lib/utils";
import { DashHeader, Panel } from "@/components/dashboard/header";
import { Badge, EmptyState } from "@/components/ui/misc";
import { Textarea } from "@/components/ui/form";
import { LinkButton } from "@/components/ui/button";
import { SubmitButton } from "@/components/ui/submit-button";
import { reviewSubmission } from "./actions";

export const metadata: Metadata = { title: "Approvals" };

const TABS = ["resources", "materials", "articles"] as const;
type Tab = (typeof TABS)[number];

type Item = {
  id: string;
  title: string;
  meta: string[];
  description: string | null;
  submitter: string | null;
  submittedAt: string;
  previewHref: string | null;
  editHref: string | null;
  external?: string | null;
};

function ReviewForm({ type, item, t }: { type: Tab; item: Item; t: Dictionary }) {
  return (
    <form action={reviewSubmission} className="mt-4 space-y-3 rounded-2xl border border-navy-100 bg-navy-50/40 p-4">
      <input type="hidden" name="type" value={type} />
      <input type="hidden" name="id" value={item.id} />
      <Textarea name="review_note" rows={2} maxLength={1000} placeholder={t.manage.reviewNotePlaceholder} aria-label={t.manage.reviewNote} />
      <div className="flex flex-wrap gap-2">
        <SubmitButton name="decision" value="approve" size="sm" variant="teal" pendingText={t.common.saving}>
          <Check className="h-4 w-4" aria-hidden />
          {t.common.approve}
        </SubmitButton>
        <SubmitButton name="decision" value="reject" size="sm" variant="outline" className="text-red-700" pendingText={t.common.saving}>
          <X className="h-4 w-4" aria-hidden />
          {t.common.reject}
        </SubmitButton>
      </div>
    </form>
  );
}

export default async function ApprovalsPage({ searchParams }: PageProps<"/dashboard/approvals">) {
  const sp = await searchParams;
  await requireRole(EDITOR_ROLES, "/dashboard/approvals");
  const { t, locale } = await getI18n();
  const supabase = await createClient();
  const tab: Tab = TABS.find((x) => x === param(sp, "tab")) ?? "resources";

  const [resCount, matCount, artCount] = await Promise.all(
    TABS.map((x) => supabase.from(x).select("id", { count: "exact", head: true }).eq("status", "pending")),
  );
  const counts: Record<Tab, number> = { resources: resCount.count ?? 0, materials: matCount.count ?? 0, articles: artCount.count ?? 0 };

  let items: Item[] = [];
  let submitterIds: string[] = [];
  if (tab === "resources") {
    const { data } = await supabase
      .from("resources")
      .select("id, title, authors, kind, access_level, description, submitted_by, created_at, document_id, external_url, license")
      .eq("status", "pending")
      .order("created_at")
      .limit(50);
    submitterIds = (data ?? []).map((r) => r.submitted_by).filter((x): x is string => Boolean(x));
    items = (data ?? []).map((r) => ({
      id: r.id,
      title: r.title,
      meta: [t.enums.resourceKinds[r.kind], t.enums.accessLevels[r.access_level], r.authors?.join("، "), r.license].filter((x): x is string => Boolean(x)),
      description: r.description,
      submitter: r.submitted_by,
      submittedAt: r.created_at,
      previewHref: r.document_id ? `/read/${r.document_id}` : null,
      editHref: `/dashboard/library/${r.id}`,
      external: r.external_url,
    }));
  } else if (tab === "materials") {
    const { data } = await supabase
      .from("materials")
      .select("id, title, material_type, description, uploaded_by, created_at, document_id, external_url, visibility, courses(id, code, name_ar)")
      .eq("status", "pending")
      .order("created_at")
      .limit(50);
    submitterIds = (data ?? []).map((m) => m.uploaded_by).filter((x): x is string => Boolean(x));
    items = (data ?? []).map((m) => {
      const c = m.courses as { id: string; code: string; name_ar: string } | null;
      return {
        id: m.id,
        title: m.title,
        meta: [c ? `${c.code} · ${c.name_ar}` : null, t.enums.materialTypes[m.material_type], t.enums.visibility[m.visibility]].filter((x): x is string => Boolean(x)),
        description: m.description,
        submitter: m.uploaded_by,
        submittedAt: m.created_at,
        previewHref: m.document_id ? `/read/${m.document_id}` : null,
        editHref: c ? `/dashboard/teaching/${c.id}` : null,
        external: m.external_url,
      };
    });
  } else {
    const { data } = await supabase
      .from("articles")
      .select("id, title, slug, category, excerpt, author_id, author_display, submitted_at, created_at, references_text")
      .eq("status", "pending")
      .order("submitted_at", { nullsFirst: false })
      .limit(50);
    submitterIds = (data ?? []).map((a) => a.author_id).filter((x): x is string => Boolean(x));
    items = (data ?? []).map((a) => ({
      id: a.id,
      title: a.title,
      meta: [t.enums.articleCategories[a.category], a.references_text ? `${t.common.references}: ${a.references_text.split("\n").length}` : `${t.common.references}: 0`],
      description: a.excerpt,
      submitter: a.author_id,
      submittedAt: a.submitted_at ?? a.created_at,
      previewHref: `/articles/${a.slug}`,
      editHref: `/dashboard/articles/${a.id}`,
    }));
  }
  const { data: people } = submitterIds.length
    ? await supabase.from("public_profiles").select("id, full_name, academic_title, role").in("id", [...new Set(submitterIds)])
    : { data: [] };
  const personMap = new Map((people ?? []).map((p) => [p.id, p]));

  return (
    <div>
      <DashHeader title={t.dashboard.approvals} />
      <div className="mb-4 flex flex-wrap gap-2" role="tablist">
        {TABS.map((x) => (
          <Link
            key={x}
            href={`/dashboard/approvals?tab=${x}`}
            role="tab"
            aria-selected={tab === x}
            className={cn(
              "inline-flex items-center gap-2 rounded-full px-4 py-1.5 text-sm font-bold transition",
              tab === x ? "bg-navy-900 text-white" : "bg-white text-navy-600 ring-1 ring-navy-100 hover:bg-navy-50",
            )}
          >
            {x === "resources" ? t.manage.tabsResources : x === "materials" ? t.manage.tabsMaterials : t.manage.tabsArticles}
            <span className={cn("rounded-full px-2 text-xs tabular-nums", tab === x ? "bg-white/20" : counts[x] ? "bg-amber-100 text-amber-700" : "bg-navy-50")}>{counts[x]}</span>
          </Link>
        ))}
      </div>
      {items.length === 0 ? (
        <EmptyState icon={ClipboardCheck} title={t.manage.approvalsEmpty} />
      ) : (
        <div className="space-y-4">
          {items.map((item) => {
            const p = item.submitter ? personMap.get(item.submitter) : null;
            return (
              <Panel key={item.id}>
                <div className="p-5">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="min-w-0">
                      <h3 className="text-lg font-extrabold text-navy-900">{item.title}</h3>
                      <div className="mt-1.5 flex flex-wrap gap-1.5">
                        {item.meta.map((m, i) => (
                          <Badge key={i} tone={i === 0 ? "brand" : "gray"}>
                            {m}
                          </Badge>
                        ))}
                      </div>
                    </div>
                    <div className="flex flex-wrap gap-2">
                      {item.previewHref ? (
                        <LinkButton href={item.previewHref} size="sm" variant="outline" target="_blank">
                          <Eye className="h-4 w-4" aria-hidden />
                          {t.common.preview}
                        </LinkButton>
                      ) : null}
                      {item.external ? (
                        <a href={item.external} target="_blank" rel="noopener noreferrer" className="inline-flex h-9 items-center gap-2 rounded-xl border border-navy-200 px-3.5 text-sm font-bold text-navy-700 hover:bg-navy-50">
                          <ExternalLink className="h-4 w-4" aria-hidden />
                          {t.common.externalLink}
                        </a>
                      ) : null}
                      {item.editHref ? (
                        <LinkButton href={item.editHref} size="sm" variant="ghost">
                          {t.common.edit}
                        </LinkButton>
                      ) : null}
                    </div>
                  </div>
                  {item.description ? <p className="mt-3 line-clamp-4 text-sm leading-7 text-navy-600">{item.description}</p> : null}
                  <p className="mt-3 text-xs text-navy-400">
                    {t.manage.submittedBy}: <span className="font-bold text-navy-600">{p ? [p.academic_title, p.full_name].filter(Boolean).join(" ") : "—"}</span>
                    {p?.role ? ` (${t.enums.roles[p.role]})` : ""} · {formatDate(item.submittedAt, locale)}
                  </p>
                  <ReviewForm type={tab} item={item} t={t} />
                </div>
              </Panel>
            );
          })}
        </div>
      )}
    </div>
  );
}
