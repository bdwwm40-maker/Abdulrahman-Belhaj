import Link from "next/link";
import { BookX, SlidersHorizontal } from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import { RESOURCE_KINDS, byId, getCategories, getDepartments, type Enums } from "@/lib/data";
import type { Dictionary, Locale } from "@/lib/i18n";
import { fmt, pick } from "@/lib/i18n";
import { cn, formatNumber, intParam, param } from "@/lib/utils";
import { Alert, EmptyState } from "@/components/ui/misc";
import { Pagination } from "@/components/ui/pagination";
import { Select } from "@/components/ui/form";
import { Button } from "@/components/ui/button";
import { ResourceCard } from "./cards";
import { DynamicIcon } from "@/components/ui/dynamic-icon";

const PAGE_SIZE = 24;
const SORTS = ["relevance", "newest", "year", "popular", "title"] as const;

type SP = Record<string, string | string[] | undefined>;

export async function ResourceBrowser({
  sp,
  t,
  locale,
  basePath,
  fixedKind,
  showCategoryChips = false,
}: {
  sp: SP;
  t: Dictionary;
  locale: Locale;
  basePath: string;
  fixedKind?: Enums<"resource_kind">;
  showCategoryChips?: boolean;
}) {
  const q = param(sp, "q");
  const kindParam = param(sp, "kind") as Enums<"resource_kind"> | undefined;
  const kind = fixedKind ?? (kindParam && RESOURCE_KINDS.includes(kindParam) ? kindParam : undefined);
  const category = param(sp, "category");
  const department = param(sp, "department");
  const language = param(sp, "language");
  const yearFrom = intParam(sp, "from");
  const yearTo = intParam(sp, "to");
  const hasFile = param(sp, "file") === "1" ? true : undefined;
  const sortParam = param(sp, "sort");
  const sort = SORTS.includes(sortParam as (typeof SORTS)[number]) ? sortParam! : q ? "relevance" : "newest";
  const page = Math.max(1, intParam(sp, "page") ?? 1);

  const [categories, departments] = await Promise.all([getCategories(), getDepartments()]);
  const categoryId = categories.find((c) => c.slug === category || c.id === category)?.id;
  const departmentId = departments.find((d) => d.slug === department || d.id === department)?.id;

  const supabase = await createClient();
  const args = {
    q: q ?? undefined,
    p_kind: kind,
    p_category: categoryId,
    p_department: departmentId,
    p_language: language,
    p_year_from: yearFrom,
    p_year_to: yearTo,
    p_has_file: hasFile,
    p_sort: sort,
    p_limit: PAGE_SIZE,
    p_offset: (page - 1) * PAGE_SIZE,
  };
  let { data } = await supabase.rpc("search_resources", { ...args, p_match: "and" });
  let partial = false;
  if (q && (data?.length ?? 0) === 0 && page === 1) {
    const fallback = await supabase.rpc("search_resources", { ...args, p_match: "or" });
    if (fallback.data?.length) {
      data = fallback.data;
      partial = true;
    }
  }
  const rows = data ?? [];
  const total = Number(rows[0]?.total_count ?? 0);
  const categoryMap = byId(categories);

  const chipHref = (slug?: string) => {
    const s = new URLSearchParams();
    if (q) s.set("q", q);
    if (slug) s.set("category", slug);
    const qs = s.toString();
    return qs ? `${basePath}?${qs}` : basePath;
  };

  return (
    <div className="container-page py-10">
      {showCategoryChips ? (
        <div className="mb-8">
          <h2 className="mb-3 text-sm font-extrabold text-navy-700">{t.library.browseByCategory}</h2>
          <div className="scrollbar-thin -mx-1 flex gap-2 overflow-x-auto px-1 pb-2">
            <Link
              href={chipHref()}
              className={cn("shrink-0 rounded-xl border px-3.5 py-2 text-sm font-bold transition", !categoryId ? "border-navy-900 bg-navy-900 text-white" : "border-navy-200 bg-white text-navy-700 hover:border-brand-300")}
            >
              {t.common.all}
            </Link>
            {categories.map((c) => (
              <Link
                key={c.id}
                href={chipHref(c.slug)}
                className={cn(
                  "inline-flex shrink-0 items-center gap-2 rounded-xl border px-3.5 py-2 text-sm font-bold transition",
                  categoryId === c.id ? "border-navy-900 bg-navy-900 text-white" : "border-navy-200 bg-white text-navy-700 hover:border-brand-300",
                )}
              >
                <DynamicIcon name={c.icon} className="h-4 w-4" style={{ color: categoryId === c.id ? undefined : c.color ?? undefined }} />
                {pick(locale, c.name_ar, c.name_en)}
              </Link>
            ))}
          </div>
        </div>
      ) : null}

      <div className="grid gap-8 lg:grid-cols-[17rem_1fr]">
        {/* Filters */}
        <aside>
          <form action={basePath} method="get" className="card sticky top-24 space-y-4 p-5">
            <p className="flex items-center gap-2 text-sm font-extrabold text-navy-900">
              <SlidersHorizontal className="h-4 w-4 text-brand-500" aria-hidden />
              {t.common.filters}
            </p>
            {q ? <input type="hidden" name="q" value={q} /> : null}
            {!fixedKind ? (
              <FilterSelect name="kind" label={t.library.kind} value={kind} anyLabel={t.common.all}
                options={RESOURCE_KINDS.map((k) => ({ value: k, label: t.enums.resourceKinds[k] }))} />
            ) : null}
            {!showCategoryChips ? (
              <FilterSelect name="category" label={t.common.category} value={categories.find((c) => c.id === categoryId)?.slug} anyLabel={t.common.all}
                options={categories.map((c) => ({ value: c.slug, label: pick(locale, c.name_ar, c.name_en) }))} />
            ) : categoryId ? (
              <input type="hidden" name="category" value={categories.find((c) => c.id === categoryId)?.slug} />
            ) : null}
            <FilterSelect name="department" label={t.common.department} value={departments.find((d) => d.id === departmentId)?.slug} anyLabel={t.common.all}
              options={departments.map((d) => ({ value: d.slug, label: pick(locale, d.name_ar, d.name_en) }))} />
            <FilterSelect name="language" label={t.common.language} value={language} anyLabel={t.common.all}
              options={["ar", "en", "fr", "multi"].map((l) => ({ value: l, label: t.enums.languages[l] }))} />
            <div className="grid grid-cols-2 gap-2">
              <label className="text-xs font-bold text-navy-600">
                {t.library.yearFrom}
                <input name="from" type="number" min={1900} max={2100} defaultValue={yearFrom} className="mt-1 h-10 w-full rounded-lg border border-navy-200 px-2 text-sm tabular-nums" />
              </label>
              <label className="text-xs font-bold text-navy-600">
                {t.library.yearTo}
                <input name="to" type="number" min={1900} max={2100} defaultValue={yearTo} className="mt-1 h-10 w-full rounded-lg border border-navy-200 px-2 text-sm tabular-nums" />
              </label>
            </div>
            <label className="flex items-center gap-2 text-sm font-semibold text-navy-700">
              <input type="checkbox" name="file" value="1" defaultChecked={hasFile} className="h-4 w-4 accent-brand-600" />
              {t.library.onlyWithFile}
            </label>
            <FilterSelect name="sort" label={t.common.sortBy} value={sort}
              options={[
                ...(q ? [{ value: "relevance", label: t.common.relevance }] : []),
                { value: "newest", label: t.common.newest },
                { value: "year", label: t.common.byYear },
                { value: "popular", label: t.common.popular },
                { value: "title", label: t.common.byTitle },
              ]} />
            <div className="flex gap-2 pt-1">
              <Button type="submit" size="sm" className="flex-1">{t.common.search}</Button>
              <Link href={basePath} className="inline-flex h-9 items-center rounded-xl px-3 text-sm font-bold text-navy-500 hover:bg-navy-50">
                {t.common.cancel}
              </Link>
            </div>
          </form>
        </aside>

        {/* Results */}
        <section>
          <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
            <p className="text-sm font-bold text-navy-600">
              {q ? <span className="text-navy-900">{fmt(t.search.resultsFor, { q })} · </span> : null}
              {fmt(t.library.resultsCount, { count: formatNumber(total, locale) })}
            </p>
          </div>
          {partial ? <Alert tone="amber" className="mb-5">{t.library.partialMatches}</Alert> : null}
          {rows.length ? (
            <div className="grid grid-cols-2 gap-x-3 gap-y-6 sm:grid-cols-3 xl:grid-cols-4">
              {rows.map((r, i) => (
                <ResourceCard key={r.id} resource={r} category={categoryMap.get(r.category_id ?? "")} t={t} locale={locale} priority={i < 4} />
              ))}
            </div>
          ) : (
            <EmptyState icon={BookX} title={t.common.noResults} text={t.search.enterQuery} />
          )}
          <Pagination page={page} pageSize={PAGE_SIZE} total={total} basePath={basePath} params={sp} labels={{ previous: t.common.previous, next: t.common.next, of: t.common.of }} />
        </section>
      </div>
    </div>
  );
}

function FilterSelect({
  name,
  label,
  value,
  options,
  anyLabel,
}: {
  name: string;
  label: string;
  value?: string;
  options: { value: string; label: string }[];
  anyLabel?: string;
}) {
  return (
    <label className="block text-xs font-bold text-navy-600">
      {label}
      <Select name={name} defaultValue={value ?? ""} className="mt-1 h-10 text-sm">
        {anyLabel ? <option value="">{anyLabel}</option> : null}
        {options.map((o) => (
          <option key={o.value} value={o.value}>
            {o.label}
          </option>
        ))}
      </Select>
    </label>
  );
}
