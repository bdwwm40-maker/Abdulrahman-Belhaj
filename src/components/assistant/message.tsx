"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import { BookOpen, ChevronDown, FileText, GraduationCap, Info, LoaderCircle, Search, ShieldCheck, Sparkles, TriangleAlert } from "lucide-react";
import { parseQuiz, hasOpenQuizBlock, stripUnknownCitations } from "@/lib/ai/quiz";
import { useI18n } from "@/lib/i18n/client";
import { fmt } from "@/lib/i18n";
import { cn } from "@/lib/utils";
import { CopyButton } from "@/components/library/engagement";
import { QuizWidget } from "./quiz-widget";

export type UiSource = {
  n: number;
  documentId: string;
  page: number | null;
  title: string;
  sourceType: "resource" | "material" | "chat";
  sourceId: string;
  courseId: string | null;
  excerpt: string;
  cited?: boolean;
};

export type UiMessage = {
  id: string;
  role: "user" | "assistant";
  content: string;
  sources: UiSource[];
  grounded: boolean | null;
  error: string | null;
  pending?: boolean;
  phase?: "searching" | "writing";
  retrievalOnly?: boolean;
  truncated?: boolean;
};

const CITE = /\[(\d{1,2}(?:\s*,\s*\d{1,2})*)\](?!\()/g;

/** Turns [1] / [1, 3] into links the renderer shows as citation chips. */
function linkCitations(text: string): string {
  let inCode = false;
  return text
    .split("\n")
    .map((line) => {
      if (line.trim().startsWith("```")) inCode = !inCode;
      if (inCode) return line;
      return line.replace(CITE, (_, inner: string) =>
        inner
          .split(",")
          .map((n) => `[${n.trim()}](#cite-${n.trim()})`)
          .join(""),
      );
    })
    .join("\n");
}

function sourceHref(s: UiSource): string {
  return `/read/${s.documentId}${s.page ? `?page=${s.page}` : ""}`;
}

export function SourceList({ messageId, sources, defaultOpen }: { messageId: string; sources: UiSource[]; defaultOpen?: boolean }) {
  const { t } = useI18n();
  const [open, setOpen] = useState(Boolean(defaultOpen));
  if (!sources.length) return null;
  const typeLabel = { resource: t.assistant.libraryResource, material: t.assistant.courseMaterial, chat: t.assistant.uploadedFile };
  const TypeIcon = { resource: BookOpen, material: GraduationCap, chat: FileText };
  return (
    <div className="mt-4 rounded-2xl border border-navy-100 bg-navy-50/40">
      <button type="button" onClick={() => setOpen((v) => !v)} aria-expanded={open} className="flex w-full items-center justify-between gap-2 px-4 py-2.5 text-sm font-extrabold text-navy-800">
        <span className="flex items-center gap-2">
          <BookOpen className="h-4 w-4 text-brand-600" aria-hidden />
          {t.assistant.sourcesTitle}
          <span className="rounded-full bg-white px-2 py-0.5 text-xs text-navy-500 ring-1 ring-navy-100">{sources.length}</span>
        </span>
        <ChevronDown className={cn("h-4 w-4 transition", open && "rotate-180")} aria-hidden />
      </button>
      <ol className={cn("grid gap-2 px-3 pb-3", !open && "hidden")}>
        {sources.map((s) => {
          const Icon = TypeIcon[s.sourceType];
          return (
            <li key={s.n} id={`src-${messageId}-${s.n}`} className="rounded-xl bg-white p-3 ring-1 ring-navy-100">
              <div className="flex items-start gap-3">
                <span className="grid h-7 w-7 shrink-0 place-items-center rounded-lg bg-brand-600 text-xs font-extrabold text-white tabular-nums">{s.n}</span>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-bold text-navy-900" title={s.title}>{s.title}</p>
                  <p className="mt-0.5 flex flex-wrap items-center gap-x-2 text-xs text-navy-500">
                    <span className="inline-flex items-center gap-1">
                      <Icon className="h-3.5 w-3.5" aria-hidden />
                      {typeLabel[s.sourceType]}
                    </span>
                    {s.page ? <span>· {fmt(t.assistant.page, { n: s.page })}</span> : null}
                  </p>
                  <p className="mt-2 line-clamp-3 text-xs leading-6 text-navy-600" dir="auto">{s.excerpt}</p>
                </div>
                <Link href={sourceHref(s)} className="shrink-0 rounded-lg px-2 py-1 text-xs font-bold text-brand-700 hover:bg-brand-50">
                  {s.page ? fmt(t.assistant.openAtPage, { n: s.page }) : t.assistant.openSource}
                </Link>
              </div>
            </li>
          );
        })}
      </ol>
    </div>
  );
}

export function AssistantMessage({ message }: { message: UiMessage }) {
  const { t } = useI18n();
  const streamingQuiz = message.pending && hasOpenQuizBlock(message.content);
  const { quiz, text } = useMemo(() => {
    // Never show a citation marker that has no matching source.
    const content = stripUnknownCitations(message.content, message.sources.length);
    if (message.pending) {
      const cut = content.indexOf("```quiz");
      return { quiz: null, text: cut >= 0 ? content.slice(0, cut) : content };
    }
    return parseQuiz(content);
  }, [message.content, message.pending, message.sources.length]);
  const [sourcesOpen, setSourcesOpen] = useState(0);

  const cite = (n: number) => {
    setSourcesOpen((v) => v + 1);
    requestAnimationFrame(() => {
      const el = document.getElementById(`src-${message.id}-${n}`);
      if (!el) return;
      el.scrollIntoView({ behavior: "smooth", block: "center" });
      el.classList.remove("source-flash");
      void el.offsetWidth;
      el.classList.add("source-flash");
    });
  };

  const errorText = message.error && message.error !== "not_configured" && message.error !== "aborted" && message.error !== "refused"
    ? (t.assistant.errors as Record<string, string>)[message.error] ?? t.assistant.errors.failed
    : null;

  return (
    <div className="flex gap-3">
      <div className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-gradient-to-br from-brand-600 to-teal-500 text-white shadow-soft">
        <Sparkles className="h-4.5 w-4.5" aria-hidden />
      </div>
      <div className="min-w-0 flex-1">
        {message.pending && !message.content ? (
          <p className="flex items-center gap-2 py-2 text-sm font-semibold text-navy-500">
            <LoaderCircle className="h-4 w-4 animate-spin text-brand-500" aria-hidden />
            {message.phase === "writing" ? t.assistant.thinking : t.assistant.searchingLibrary}
          </p>
        ) : null}

        {message.retrievalOnly ? (
          <div className="rounded-2xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm leading-7 text-amber-900">
            <p className="flex items-center gap-2 font-bold">
              <Search className="h-4 w-4" aria-hidden />
              {t.assistant.retrievalOnly}
            </p>
            {!message.sources.length ? <p className="mt-1">{t.assistant.noSourcesFound}</p> : null}
          </div>
        ) : null}

        {!message.pending && !message.retrievalOnly && message.content ? (
          <div className="mb-2 flex flex-wrap items-center gap-2">
            {message.grounded ? (
              <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 px-2.5 py-1 text-xs font-bold text-emerald-700 ring-1 ring-emerald-200">
                <ShieldCheck className="h-3.5 w-3.5" aria-hidden />
                {t.assistant.groundedBadge}
              </span>
            ) : (
              <span className="inline-flex items-center gap-1.5 rounded-full bg-amber-50 px-2.5 py-1 text-xs font-bold text-amber-800 ring-1 ring-amber-200">
                <Info className="h-3.5 w-3.5" aria-hidden />
                {t.assistant.generalBadge}
              </span>
            )}
          </div>
        ) : null}

        {text ? (
          <div className="prose-content" dir="auto">
            <ReactMarkdown
              remarkPlugins={[remarkGfm]}
              skipHtml
              components={{
                a: ({ href, children }) => {
                  if (href?.startsWith("#cite-")) {
                    const n = Number(href.slice(6));
                    return (
                      <button type="button" className="cite-chip" onClick={() => cite(n)} aria-label={`${t.assistant.sourcesTitle} ${n}`}>
                        {n}
                      </button>
                    );
                  }
                  const external = href && /^https?:\/\//.test(href);
                  return (
                    <a href={href} {...(external ? { target: "_blank", rel: "noopener noreferrer" } : {})}>
                      {children}
                    </a>
                  );
                },
                table: ({ children }) => (
                  <div className="overflow-x-auto">
                    <table>{children}</table>
                  </div>
                ),
              }}
            >
              {linkCitations(text)}
            </ReactMarkdown>
          </div>
        ) : null}

        {streamingQuiz ? (
          <p className="mt-3 flex items-center gap-2 text-sm font-semibold text-navy-500">
            <LoaderCircle className="h-4 w-4 animate-spin text-brand-500" aria-hidden />
            {t.assistant.quizTitle}…
          </p>
        ) : null}
        {quiz ? <QuizWidget quiz={quiz} onCite={cite} /> : null}

        {message.error === "refused" ? (
          <p className="rounded-xl bg-navy-50 px-4 py-3 text-sm leading-7 text-navy-700">{t.assistant.refusedText}</p>
        ) : null}
        {errorText ? (
          <p className="mt-2 flex items-start gap-2 rounded-xl bg-red-50 px-4 py-3 text-sm leading-7 text-red-800">
            <TriangleAlert className="mt-1 h-4 w-4 shrink-0" aria-hidden />
            {errorText}
          </p>
        ) : null}
        {message.error === "aborted" ? <p className="mt-2 text-xs font-semibold text-navy-400">{t.assistant.stoppedNote}</p> : null}
        {message.truncated ? <p className="mt-2 text-xs font-semibold text-amber-700">{t.assistant.truncatedNote}</p> : null}

        <SourceList key={sourcesOpen} messageId={message.id} sources={message.sources} defaultOpen={Boolean(message.retrievalOnly) || sourcesOpen > 0} />

        {!message.pending && message.content ? (
          <div className="mt-2 flex justify-end">
            <CopyButton text={message.content} label={t.assistant.copy} doneLabel={t.assistant.copied} />
          </div>
        ) : null}
      </div>
    </div>
  );
}

export function UserMessage({ message }: { message: UiMessage }) {
  return (
    <div className="flex justify-end">
      <div className="max-w-[85%] rounded-2xl rounded-se-md bg-navy-900 px-4 py-3 text-[15px] leading-7 whitespace-pre-wrap text-white shadow-soft" dir="auto">
        {message.content}
      </div>
    </div>
  );
}
