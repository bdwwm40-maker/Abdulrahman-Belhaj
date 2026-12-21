import Link from "next/link";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { cn } from "@/lib/utils";

/**
 * Server-rendered pagination that preserves the current query string.
 * `params` is the page's resolved searchParams.
 */
export function Pagination({
  page,
  pageSize,
  total,
  basePath,
  params,
  labels,
}: {
  page: number;
  pageSize: number;
  total: number;
  basePath: string;
  params: Record<string, string | string[] | undefined>;
  labels: { previous: string; next: string; of: string };
}) {
  const pages = Math.max(1, Math.ceil(total / pageSize));
  if (pages <= 1) return null;

  const href = (p: number) => {
    const sp = new URLSearchParams();
    for (const [k, v] of Object.entries(params)) {
      if (k === "page" || v === undefined) continue;
      if (Array.isArray(v)) v.forEach((x) => sp.append(k, x));
      else sp.set(k, v);
    }
    if (p > 1) sp.set("page", String(p));
    const qs = sp.toString();
    return qs ? `${basePath}?${qs}` : basePath;
  };

  const window: number[] = [];
  const start = Math.max(1, page - 2);
  const end = Math.min(pages, page + 2);
  for (let i = start; i <= end; i++) window.push(i);

  const item = "grid h-10 min-w-10 place-items-center rounded-xl px-3 text-sm font-bold transition";

  return (
    <nav className="mt-10 flex flex-wrap items-center justify-center gap-1.5" aria-label="pagination">
      {page > 1 ? (
        <Link href={href(page - 1)} className={cn(item, "border border-navy-100 bg-white text-navy-700 hover:border-brand-200")} aria-label={labels.previous}>
          <ChevronRight className="h-4 w-4 ltr:rotate-180" aria-hidden />
        </Link>
      ) : null}
      {start > 1 ? (
        <>
          <Link href={href(1)} className={cn(item, "text-navy-600 hover:bg-white")}>1</Link>
          {start > 2 ? <span className="px-1 text-navy-300">…</span> : null}
        </>
      ) : null}
      {window.map((p) => (
        <Link
          key={p}
          href={href(p)}
          aria-current={p === page ? "page" : undefined}
          className={cn(item, p === page ? "bg-navy-900 text-white shadow-sm" : "text-navy-600 hover:bg-white")}
        >
          {p}
        </Link>
      ))}
      {end < pages ? (
        <>
          {end < pages - 1 ? <span className="px-1 text-navy-300">…</span> : null}
          <Link href={href(pages)} className={cn(item, "text-navy-600 hover:bg-white")}>{pages}</Link>
        </>
      ) : null}
      {page < pages ? (
        <Link href={href(page + 1)} className={cn(item, "border border-navy-100 bg-white text-navy-700 hover:border-brand-200")} aria-label={labels.next}>
          <ChevronLeft className="h-4 w-4 ltr:rotate-180" aria-hidden />
        </Link>
      ) : null}
    </nav>
  );
}
