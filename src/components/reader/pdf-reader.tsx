"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { Document, Page, pdfjs } from "react-pdf";
import "react-pdf/dist/Page/TextLayer.css";
import "react-pdf/dist/Page/AnnotationLayer.css";
import {
  ArrowRight,
  ChevronLeft,
  ChevronRight,
  Download,
  FileSearch,
  LoaderCircle,
  Maximize2,
  Search,
  ShieldCheck,
  TriangleAlert,
  X,
  ZoomIn,
  ZoomOut,
} from "lucide-react";
import { useI18n } from "@/lib/i18n/client";
import { fmt } from "@/lib/i18n";
import { findMatches, queryTerms, type Segment } from "@/lib/search/highlight";
import { cn } from "@/lib/utils";

pdfjs.GlobalWorkerOptions.workerSrc = new URL("pdfjs-dist/build/pdf.worker.min.mjs", import.meta.url).toString();

type Result = { page: number; hits: number; snippet: Segment[] };

/** Pages of the document that contain the term (server-side full-text search). */
async function searchDocument(documentId: string, term: string): Promise<Result[]> {
  try {
    const res = await fetch(`/api/documents/${documentId}/search?q=${encodeURIComponent(term)}`);
    const json = (await res.json()) as { results?: Result[] };
    return json.results ?? [];
  } catch {
    return [];
  }
}

function escapeHtml(s: string) {
  return s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);
}

export default function PdfReader({
  documentId,
  title,
  backHref,
  canDownload,
  indexReady,
  initialPage = 1,
  initialQuery = "",
}: {
  documentId: string;
  title: string;
  backHref: string;
  canDownload: boolean;
  indexReady: boolean;
  initialPage?: number;
  initialQuery?: string;
}) {
  const { t } = useI18n();
  const [numPages, setNumPages] = useState(0);
  const [page, setPage] = useState(Math.max(1, initialPage));
  const [scale, setScale] = useState(1);
  const [width, setWidth] = useState(800);
  const [error, setError] = useState(false);
  const [panel, setPanel] = useState(Boolean(initialQuery));
  const [query, setQuery] = useState(initialQuery);
  const [activeQuery, setActiveQuery] = useState(initialQuery);
  const [results, setResults] = useState<Result[] | null>(null);
  const [searching, setSearching] = useState(() => initialQuery.trim().length >= 2);
  const [pageInput, setPageInput] = useState(String(initialPage));
  const viewport = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = viewport.current;
    if (!el) return;
    const ro = new ResizeObserver(([entry]) => setWidth(Math.max(280, Math.min(entry.contentRect.width - 32, 1100))));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const go = useCallback(
    (p: number) => {
      const next = Math.min(Math.max(1, p), numPages || p);
      setPage(next);
      setPageInput(String(next));
      viewport.current?.scrollTo({ top: 0, behavior: "smooth" });
    },
    [numPages],
  );

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.target as HTMLElement)?.tagName === "INPUT") return;
      if (e.key === "ArrowLeft") go(document.dir === "rtl" ? page + 1 : page - 1);
      if (e.key === "ArrowRight") go(document.dir === "rtl" ? page - 1 : page + 1);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [go, page]);

  const runSearch = useCallback(
    async (q: string) => {
      const term = q.trim();
      setActiveQuery(term);
      if (term.length < 2) {
        setResults(null);
        return;
      }
      setSearching(true);
      setResults(await searchDocument(documentId, term));
      setSearching(false);
    },
    [documentId],
  );

  // Opened from a search result (?q=…): show where the term occurs right away.
  useEffect(() => {
    const term = initialQuery.trim();
    if (term.length < 2) return;
    let current = true;
    void searchDocument(documentId, term).then((hits) => {
      if (!current) return;
      setResults(hits);
      setSearching(false);
    });
    return () => {
      current = false;
    };
  }, [documentId, initialQuery]);

  const terms = useMemo(() => queryTerms(activeQuery), [activeQuery]);
  const textRenderer = useCallback(
    ({ str }: { str: string }) => {
      if (!terms.length) return escapeHtml(str);
      const ranges = findMatches(str, terms);
      if (!ranges.length) return escapeHtml(str);
      let out = "";
      let pos = 0;
      for (const [s, e] of ranges) {
        out += escapeHtml(str.slice(pos, s)) + `<mark class="pdf-hit">${escapeHtml(str.slice(s, e))}</mark>`;
        pos = e;
      }
      return out + escapeHtml(str.slice(pos));
    },
    [terms],
  );

  const file = useMemo(() => ({ url: `/api/documents/${documentId}/file` }), [documentId]);

  return (
    <div className="flex h-[calc(100dvh-72px)] flex-col bg-navy-50/60 print:hidden">
      {/* Toolbar */}
      <div className="flex flex-wrap items-center gap-2 border-b border-navy-100 bg-white px-3 py-2 sm:px-4">
        <Link href={backHref} className="grid h-9 w-9 place-items-center rounded-lg text-navy-600 hover:bg-navy-50" aria-label={t.reader.backToDetails}>
          <ArrowRight className="h-5 w-5 ltr:rotate-180" aria-hidden />
        </Link>
        <p className="min-w-0 flex-1 truncate text-sm font-extrabold text-navy-900" title={title}>{title}</p>

        <div className="flex items-center gap-1 rounded-xl bg-navy-50 p-1">
          <button type="button" onClick={() => go(page - 1)} disabled={page <= 1} className="grid h-8 w-8 place-items-center rounded-lg hover:bg-white disabled:opacity-40" aria-label={t.common.previous}>
            <ChevronRight className="h-4 w-4 ltr:rotate-180" aria-hidden />
          </button>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              go(Number(pageInput) || 1);
            }}
            className="flex items-center gap-1 text-xs font-bold text-navy-600"
          >
            <input
              value={pageInput}
              onChange={(e) => setPageInput(e.target.value.replace(/\D/g, ""))}
              aria-label={t.reader.goToPage}
              className="h-8 w-11 rounded-lg border border-navy-200 bg-white text-center tabular-nums"
              inputMode="numeric"
            />
            <span className="tabular-nums">/ {numPages || "…"}</span>
          </form>
          <button type="button" onClick={() => go(page + 1)} disabled={numPages > 0 && page >= numPages} className="grid h-8 w-8 place-items-center rounded-lg hover:bg-white disabled:opacity-40" aria-label={t.common.next}>
            <ChevronLeft className="h-4 w-4 ltr:rotate-180" aria-hidden />
          </button>
        </div>

        <div className="flex items-center gap-1 rounded-xl bg-navy-50 p-1">
          <button type="button" onClick={() => setScale((s) => Math.max(0.5, +(s - 0.15).toFixed(2)))} className="grid h-8 w-8 place-items-center rounded-lg hover:bg-white" aria-label={t.reader.zoomOut}>
            <ZoomOut className="h-4 w-4" aria-hidden />
          </button>
          <span className="w-11 text-center text-xs font-bold text-navy-600 tabular-nums">{Math.round(scale * 100)}%</span>
          <button type="button" onClick={() => setScale((s) => Math.min(3, +(s + 0.15).toFixed(2)))} className="grid h-8 w-8 place-items-center rounded-lg hover:bg-white" aria-label={t.reader.zoomIn}>
            <ZoomIn className="h-4 w-4" aria-hidden />
          </button>
          <button type="button" onClick={() => setScale(1)} className="grid h-8 w-8 place-items-center rounded-lg hover:bg-white" aria-label={t.reader.fitWidth}>
            <Maximize2 className="h-4 w-4" aria-hidden />
          </button>
        </div>

        <button
          type="button"
          onClick={() => setPanel((v) => !v)}
          aria-pressed={panel}
          className={cn("inline-flex h-10 items-center gap-2 rounded-xl px-3 text-sm font-bold", panel ? "bg-brand-600 text-white" : "bg-navy-50 text-navy-700 hover:bg-navy-100")}
        >
          <FileSearch className="h-4 w-4" aria-hidden />
          <span className="hidden sm:inline">{t.reader.findInDocument}</span>
        </button>
        {canDownload ? (
          <a href={`/api/documents/${documentId}/file?download=1`} className="inline-flex h-10 items-center gap-2 rounded-xl bg-navy-900 px-3 text-sm font-bold text-white hover:bg-navy-800">
            <Download className="h-4 w-4" aria-hidden />
            <span className="hidden sm:inline">{t.common.download}</span>
          </a>
        ) : (
          <span className="hidden items-center gap-1.5 rounded-xl bg-teal-50 px-3 py-2 text-xs font-bold text-teal-700 md:inline-flex" title={t.reader.protectedNotice}>
            <ShieldCheck className="h-4 w-4" aria-hidden />
            {t.common.readOnline}
          </span>
        )}
      </div>

      <div className="flex min-h-0 flex-1">
        {/* Viewer */}
        <div
          ref={viewport}
          className="scrollbar-thin min-w-0 flex-1 overflow-auto p-4"
          onContextMenu={canDownload ? undefined : (e) => e.preventDefault()}
        >
          {error ? (
            <div className="mx-auto mt-20 max-w-md text-center">
              <TriangleAlert className="mx-auto h-10 w-10 text-amber-500" aria-hidden />
              <p className="mt-3 font-bold text-navy-800">{t.reader.loadError}</p>
            </div>
          ) : (
            <Document
              file={file}
              onLoadSuccess={({ numPages: n }) => {
                setNumPages(n);
                if (page > n) go(n);
              }}
              onLoadError={() => setError(true)}
              loading={
                <div className="mt-24 flex flex-col items-center gap-3 text-sm font-bold text-navy-500">
                  <LoaderCircle className="h-8 w-8 animate-spin text-brand-500" aria-hidden />
                  {t.reader.loadingDocument}
                </div>
              }
              className="flex justify-center"
            >
              <div className="overflow-hidden rounded-md bg-white shadow-lift ring-1 ring-navy-100" dir="ltr">
                <Page
                  pageNumber={page}
                  width={width * scale}
                  customTextRenderer={textRenderer}
                  renderAnnotationLayer
                  renderTextLayer
                  loading={<div style={{ width: width * scale, height: width * scale * 1.3 }} className="animate-pulse bg-navy-50" />}
                />
              </div>
            </Document>
          )}
          {!canDownload ? <p className="mt-4 text-center text-xs font-semibold text-navy-400">{t.reader.protectedNotice}</p> : null}
        </div>

        {/* Search panel */}
        {panel ? (
          <aside className="flex w-full max-w-sm shrink-0 flex-col border-s border-navy-100 bg-white max-md:absolute max-md:inset-y-0 max-md:end-0 max-md:z-20 max-md:shadow-2xl">
            <div className="flex items-center justify-between gap-2 border-b border-navy-50 px-4 py-3">
              <p className="text-sm font-extrabold">{t.reader.findInDocument}</p>
              <button type="button" onClick={() => setPanel(false)} className="grid h-8 w-8 place-items-center rounded-lg hover:bg-navy-50" aria-label={t.common.close}>
                <X className="h-4 w-4" aria-hidden />
              </button>
            </div>
            {!indexReady ? (
              <p className="m-4 rounded-xl bg-amber-50 p-3 text-xs leading-6 font-semibold text-amber-800">{t.reader.textNotIndexed}</p>
            ) : null}
            <form
              className="p-4"
              onSubmit={(e) => {
                e.preventDefault();
                void runSearch(query);
              }}
            >
              <div className="flex items-center gap-2 rounded-xl border border-navy-200 px-3 focus-within:border-brand-400 focus-within:ring-4 focus-within:ring-brand-100">
                <Search className="h-4 w-4 text-navy-400" aria-hidden />
                <input
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder={t.reader.searchPlaceholder}
                  className="h-10 min-w-0 flex-1 bg-transparent text-sm focus:outline-none"
                  disabled={!indexReady}
                  autoFocus
                />
                {searching ? <LoaderCircle className="h-4 w-4 animate-spin text-navy-300" aria-hidden /> : null}
              </div>
            </form>
            <div className="scrollbar-thin flex-1 overflow-y-auto px-4 pb-4">
              {results === null ? null : results.length === 0 ? (
                <p className="py-6 text-center text-sm text-navy-500">{t.reader.noMatches}</p>
              ) : (
                <>
                  <p className="mb-2 text-xs font-bold text-navy-500">{t.reader.matchesOnPages}: {results.length}</p>
                  <ul className="space-y-2">
                    {results.map((r) => (
                      <li key={r.page}>
                        <button
                          type="button"
                          onClick={() => go(r.page)}
                          className={cn("w-full rounded-xl border p-3 text-start transition", r.page === page ? "border-brand-300 bg-brand-50" : "border-navy-100 hover:border-brand-200 hover:bg-navy-50/60")}
                        >
                          <span className="text-xs font-extrabold text-brand-700">{fmt(t.search.onPage, { n: r.page })}</span>
                          <span className="mt-1 block text-xs leading-6 text-navy-600" dir="auto">
                            {r.snippet.map((s, i) => (s.hit ? <mark key={i} className="search-hit">{s.text}</mark> : <span key={i}>{s.text}</span>))}
                          </span>
                        </button>
                      </li>
                    ))}
                  </ul>
                </>
              )}
            </div>
          </aside>
        ) : null}
      </div>
    </div>
  );
}
