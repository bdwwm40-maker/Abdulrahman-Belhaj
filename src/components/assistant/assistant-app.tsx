"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Image from "next/image";
import {
  ArrowUp,
  CircleStop,
  ClipboardCheck,
  FileText,
  GraduationCap,
  History,
  Languages,
  Lightbulb,
  LoaderCircle,
  MessageSquare,
  Paperclip,
  Plus,
  Presentation,
  Scale,
  ScrollText,
  ShieldCheck,
  Trash2,
  TriangleAlert,
  X,
  CheckCircle2,
} from "lucide-react";
import { toast } from "sonner";
import { useI18n } from "@/lib/i18n/client";
import { fmt } from "@/lib/i18n";
import { cn } from "@/lib/utils";
import { ACCEPT_ATTR } from "@/lib/documents/validate";
import { uploadDocument, waitForIndex, UploadError } from "@/lib/upload-client";
import { AssistantMessage, UserMessage, type UiMessage, type UiSource } from "./message";

export type ConversationSummary = { id: string; title: string; mode: string; course_id: string | null; updated_at: string };
type Attachment = { id: string; file_name: string; status: "uploading" | "processing" | "ready" | "failed"; progress?: number };
type Scope = { courseId: string | null; courseName: string | null; resourceId: string | null; resourceTitle: string | null };

const MODES = [
  { id: "explain", icon: Lightbulb },
  { id: "summarize", icon: ScrollText },
  { id: "terminology", icon: Languages },
  { id: "quiz", icon: ClipboardCheck },
  { id: "exam", icon: GraduationCap },
  { id: "compare", icon: Scale },
  { id: "teach", icon: Presentation },
] as const;
type Mode = (typeof MODES)[number]["id"];

type StoredMessage = { id: string; role: string; content: string; sources: unknown; grounded: boolean | null; error: string | null };

function toUi(m: StoredMessage): UiMessage {
  return {
    id: m.id,
    role: m.role === "assistant" ? "assistant" : "user",
    content: m.content,
    sources: Array.isArray(m.sources) ? (m.sources as UiSource[]) : [],
    grounded: m.grounded,
    error: m.error,
    retrievalOnly: m.role === "assistant" && m.error === "not_configured",
  };
}

export function AssistantApp({
  configured,
  isAdmin,
  initialConversations,
  initialConversation,
  initialScope,
  initialMode,
  remaining,
}: {
  configured: boolean;
  isAdmin: boolean;
  initialConversations: ConversationSummary[];
  initialConversation: { id: string; messages: StoredMessage[]; attachments: { id: string; file_name: string; index_status: string }[] } | null;
  initialScope: Scope;
  initialMode: Mode;
  remaining: number | null;
}) {
  const { t, locale } = useI18n();
  const [conversations, setConversations] = useState(initialConversations);
  const [activeId, setActiveId] = useState<string | null>(initialConversation?.id ?? null);
  const [messages, setMessages] = useState<UiMessage[]>(() => initialConversation?.messages.map(toUi) ?? []);
  const [attachments, setAttachments] = useState<Attachment[]>(() =>
    (initialConversation?.attachments ?? []).map((a) => ({ id: a.id, file_name: a.file_name, status: a.index_status === "ready" ? "ready" : a.index_status === "failed" || a.index_status === "unsupported" ? "failed" : "processing" })),
  );
  const [mode, setMode] = useState<Mode>(initialMode);
  const [scope, setScope] = useState<Scope>(initialScope);
  const [input, setInput] = useState("");
  const [busy, setBusy] = useState(false);
  const [left, setLeft] = useState(remaining);
  const [historyOpen, setHistoryOpen] = useState(false);
  const abortRef = useRef<AbortController | null>(null);
  const scrollRef = useRef<HTMLDivElement>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const textRef = useRef<HTMLTextAreaElement>(null);

  const scrollToBottom = useCallback(() => {
    const el = scrollRef.current;
    if (el) el.scrollTo({ top: el.scrollHeight, behavior: "smooth" });
  }, []);
  useEffect(scrollToBottom, [messages.length, scrollToBottom]);

  useEffect(() => {
    const el = textRef.current;
    if (!el) return;
    el.style.height = "auto";
    el.style.height = `${Math.min(el.scrollHeight, 220)}px`;
  }, [input]);

  const setUrl = (id: string | null) => {
    const url = new URL(window.location.href);
    if (id) url.searchParams.set("c", id);
    else url.searchParams.delete("c");
    window.history.replaceState(null, "", url.toString());
  };

  const openConversation = async (id: string) => {
    if (busy) return;
    setHistoryOpen(false);
    const res = await fetch(`/api/ai/conversations/${id}`, { cache: "no-store" });
    if (!res.ok) return;
    const json = (await res.json()) as { messages: StoredMessage[]; attachments: { id: string; file_name: string; index_status: string }[] };
    setActiveId(id);
    setMessages(json.messages.map(toUi));
    setAttachments(json.attachments.map((a) => ({ id: a.id, file_name: a.file_name, status: a.index_status === "ready" ? "ready" : a.index_status === "failed" || a.index_status === "unsupported" ? "failed" : "processing" })));
    setUrl(id);
  };

  const newChat = () => {
    if (busy) return;
    setActiveId(null);
    setMessages([]);
    setAttachments([]);
    setHistoryOpen(false);
    setUrl(null);
    textRef.current?.focus();
  };

  const removeConversation = async (id: string) => {
    if (!window.confirm(t.assistant.deleteChat + "؟")) return;
    const res = await fetch(`/api/ai/conversations/${id}`, { method: "DELETE" });
    if (!res.ok) return;
    setConversations((c) => c.filter((x) => x.id !== id));
    if (id === activeId) newChat();
  };

  const ensureConversation = async (): Promise<string | null> => {
    if (activeId) return activeId;
    const res = await fetch("/api/ai/conversations", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ mode, courseId: scope.courseId }),
    });
    if (!res.ok) return null;
    const { conversation } = (await res.json()) as { conversation: ConversationSummary };
    setActiveId(conversation.id);
    setConversations((c) => [conversation, ...c]);
    setUrl(conversation.id);
    return conversation.id;
  };

  const attach = async (file: File) => {
    const conversationId = await ensureConversation();
    if (!conversationId) return;
    const tempId = `tmp-${Date.now()}`;
    setAttachments((a) => [...a, { id: tempId, file_name: file.name, status: "uploading", progress: 0 }]);
    try {
      const doc = await uploadDocument(file, "chat", {
        conversationId,
        onProgress: (p) => setAttachments((a) => a.map((x) => (x.id === tempId ? { ...x, progress: p } : x))),
      });
      setAttachments((a) => a.map((x) => (x.id === tempId ? { id: doc.id, file_name: doc.file_name, status: "processing" } : x)));
      const status = await waitForIndex(doc.id);
      setAttachments((a) => a.map((x) => (x.id === doc.id ? { ...x, status: status === "ready" ? "ready" : status === "processing" ? "processing" : "failed" } : x)));
      if (status !== "ready" && status !== "processing") toast.error(t.assistant.attachFailed);
    } catch (err) {
      setAttachments((a) => a.filter((x) => x.id !== tempId));
      toast.error(err instanceof UploadError && err.code === "too_large" ? t.assistant.errors.upload : t.assistant.errors.upload);
    }
  };

  const removeAttachment = async (id: string) => {
    if (id.startsWith("tmp-")) return;
    const res = await fetch(`/api/documents/${id}`, { method: "DELETE" });
    if (res.ok) setAttachments((a) => a.filter((x) => x.id !== id));
  };

  const updateLast = (fn: (m: UiMessage) => UiMessage) =>
    setMessages((ms) => {
      const copy = [...ms];
      copy[copy.length - 1] = fn(copy[copy.length - 1]);
      return copy;
    });

  const send = async (text: string) => {
    const question = text.trim();
    if (!question || busy) return;
    setInput("");
    setBusy(true);
    const userMsg: UiMessage = { id: `u-${Date.now()}`, role: "user", content: question, sources: [], grounded: null, error: null };
    const draft: UiMessage = { id: `a-${Date.now()}`, role: "assistant", content: "", sources: [], grounded: null, error: null, pending: true, phase: "searching" };
    setMessages((m) => [...m, userMsg, draft]);
    const controller = new AbortController();
    abortRef.current = controller;

    try {
      const res = await fetch("/api/ai/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ conversationId: activeId, message: question, mode, courseId: scope.courseId, resourceId: scope.resourceId }),
        signal: controller.signal,
      });
      if (!res.ok || !res.body) {
        const json = await res.json().catch(() => ({}));
        const msg = json.error === "limit_reached" ? t.assistant.limitReached : t.assistant.errorGeneric;
        updateLast((m) => ({ ...m, pending: false, error: "failed", content: "" }));
        toast.error(msg);
        if (json.error === "limit_reached") setLeft(0);
        return;
      }
      const reader = res.body.pipeThrough(new TextDecoderStream()).getReader();
      let buf = "";
      for (;;) {
        const { value, done } = await reader.read();
        if (done) break;
        buf += value;
        const lines = buf.split("\n");
        buf = lines.pop() ?? "";
        for (const line of lines) {
          if (!line.trim()) continue;
          const ev = JSON.parse(line);
          if (ev.type === "conversation") {
            setActiveId(ev.id);
            setUrl(ev.id);
            setConversations((c) => [{ id: ev.id, title: ev.title, mode, course_id: scope.courseId, updated_at: new Date().toISOString() }, ...c.filter((x) => x.id !== ev.id)]);
          } else if (ev.type === "sources") {
            updateLast((m) => ({ ...m, sources: ev.sources, phase: "writing" }));
          } else if (ev.type === "delta") {
            updateLast((m) => ({ ...m, content: m.content + ev.text }));
          } else if (ev.type === "error") {
            updateLast((m) => ({ ...m, error: ev.code }));
          } else if (ev.type === "done") {
            updateLast((m) => ({
              ...m,
              id: ev.messageId ?? m.id,
              pending: false,
              grounded: ev.grounded,
              retrievalOnly: ev.retrievalOnly,
              truncated: ev.truncated,
              error: ev.refused ? "refused" : m.error,
              content: ev.refused ? "" : m.content,
            }));
            if (!ev.retrievalOnly && left !== null) setLeft((n) => (n === null ? n : Math.max(0, n - 1)));
          }
        }
      }
      // Bump the conversation in the history list.
      setConversations((c) => {
        const id = activeId;
        if (!id) return c;
        const cur = c.find((x) => x.id === id);
        return cur ? [{ ...cur, title: cur.title || question.slice(0, 80), updated_at: new Date().toISOString() }, ...c.filter((x) => x.id !== id)] : c;
      });
    } catch {
      updateLast((m) => ({ ...m, pending: false, error: controller.signal.aborted ? "aborted" : "network" }));
    } finally {
      setBusy(false);
      abortRef.current = null;
      setMessages((ms) => ms.map((m) => (m.pending ? { ...m, pending: false } : m)));
    }
  };

  const dateFmt = new Intl.DateTimeFormat(locale === "ar" ? "ar-LY-u-nu-latn" : "en-GB", { day: "numeric", month: "short" });
  const empty = messages.length === 0;

  const historyPanel = (
    <div className="flex h-full flex-col">
      <div className="p-3">
        <button type="button" onClick={newChat} className="flex w-full items-center justify-center gap-2 rounded-xl bg-navy-900 px-4 py-2.5 text-sm font-bold text-white shadow-soft hover:bg-navy-800">
          <Plus className="h-4 w-4" aria-hidden />
          {t.assistant.newChat}
        </button>
      </div>
      <p className="flex items-center gap-2 px-4 pt-2 pb-2 text-xs font-extrabold tracking-wide text-navy-400">
        <History className="h-3.5 w-3.5" aria-hidden />
        {t.assistant.history}
      </p>
      <ul className="scrollbar-thin flex-1 space-y-0.5 overflow-y-auto px-2 pb-4">
        {conversations.length === 0 ? <li className="px-3 py-6 text-center text-xs text-navy-400">{t.assistant.noHistory}</li> : null}
        {conversations.map((c) => (
          <li key={c.id} className="group relative">
            <button
              type="button"
              onClick={() => openConversation(c.id)}
              className={cn(
                "flex w-full items-start gap-2 rounded-xl px-3 py-2.5 pe-9 text-start text-sm transition",
                c.id === activeId ? "bg-brand-50 font-bold text-brand-800" : "text-navy-700 hover:bg-navy-50",
              )}
            >
              <MessageSquare className="mt-0.5 h-4 w-4 shrink-0 opacity-60" aria-hidden />
              <span className="min-w-0 flex-1">
                <span className="block truncate" dir="auto">{c.title || t.assistant.newChat}</span>
                <span className="text-[11px] font-medium text-navy-400">{dateFmt.format(new Date(c.updated_at))}</span>
              </span>
            </button>
            <button
              type="button"
              onClick={() => removeConversation(c.id)}
              aria-label={t.assistant.deleteChat}
              className="absolute end-1.5 top-2 grid h-7 w-7 place-items-center rounded-lg text-navy-400 opacity-0 transition group-hover:opacity-100 hover:bg-red-50 hover:text-red-600 focus:opacity-100"
            >
              <Trash2 className="h-3.5 w-3.5" aria-hidden />
            </button>
          </li>
        ))}
      </ul>
    </div>
  );

  return (
    <div className="relative flex h-[calc(100dvh-72px)] bg-surface">
      {/* History (desktop) */}
      <aside className="hidden w-72 shrink-0 border-e border-navy-100 bg-white lg:block">{historyPanel}</aside>
      {/* History (mobile drawer) */}
      {historyOpen ? (
        <div className="fixed inset-0 z-40 lg:hidden" role="dialog" aria-modal="true">
          <button type="button" className="absolute inset-0 bg-navy-950/40" onClick={() => setHistoryOpen(false)} aria-label={t.common.close} />
          <aside className="absolute inset-y-0 start-0 w-80 max-w-[85%] bg-white shadow-2xl">{historyPanel}</aside>
        </div>
      ) : null}

      <section className="flex min-w-0 flex-1 flex-col">
        {/* Top bar: modes and scope */}
        <div className="border-b border-navy-100 bg-white/90 px-3 py-2 backdrop-blur sm:px-5">
          <div className="flex items-center gap-2">
            <button type="button" onClick={() => setHistoryOpen(true)} className="grid h-9 w-9 shrink-0 place-items-center rounded-lg text-navy-600 hover:bg-navy-50 lg:hidden" aria-label={t.assistant.history}>
              <History className="h-5 w-5" aria-hidden />
            </button>
            <div className="scrollbar-thin -mb-1 flex flex-1 gap-1.5 overflow-x-auto pb-1" role="radiogroup" aria-label={t.assistant.modeLabel}>
              {MODES.map(({ id, icon: Icon }) => (
                <button
                  key={id}
                  type="button"
                  role="radio"
                  aria-checked={mode === id}
                  title={t.assistant.modeHints[id]}
                  onClick={() => setMode(id)}
                  className={cn(
                    "inline-flex shrink-0 items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-bold transition",
                    mode === id ? "bg-brand-600 text-white shadow-soft" : "bg-navy-50 text-navy-700 hover:bg-navy-100",
                  )}
                >
                  <Icon className="h-3.5 w-3.5" aria-hidden />
                  {t.assistant.modes[id]}
                </button>
              ))}
            </div>
          </div>
          {scope.courseId || scope.resourceId ? (
            <div className="mt-2 flex flex-wrap items-center gap-2 text-xs">
              <span className="font-bold text-navy-500">{t.assistant.courseScope}:</span>
              <span className="inline-flex items-center gap-1.5 rounded-full bg-teal-50 px-2.5 py-1 font-bold text-teal-800 ring-1 ring-teal-200">
                {scope.resourceId ? fmt(t.assistant.scopeResource, { title: scope.resourceTitle ?? "" }) : fmt(t.assistant.scopeCourse, { name: scope.courseName ?? "" })}
                <button type="button" onClick={() => setScope({ courseId: null, courseName: null, resourceId: null, resourceTitle: null })} aria-label={t.assistant.clearScope} className="rounded-full p-0.5 hover:bg-teal-100">
                  <X className="h-3 w-3" aria-hidden />
                </button>
              </span>
            </div>
          ) : null}
        </div>

        {!configured ? (
          <div className="border-b border-amber-200 bg-amber-50 px-4 py-3 text-sm leading-7 text-amber-900 sm:px-6">
            <p className="flex items-center gap-2 font-extrabold">
              <TriangleAlert className="h-4 w-4" aria-hidden />
              {t.assistant.notConfiguredTitle}
            </p>
            <p>{t.assistant.notConfiguredText}</p>
            {isAdmin ? <p className="mt-1 text-xs font-semibold">{t.assistant.notConfiguredAdmin}</p> : null}
          </div>
        ) : null}

        {/* Conversation */}
        <div ref={scrollRef} className="scrollbar-thin flex-1 overflow-y-auto">
          <div className="mx-auto w-full max-w-3xl px-4 py-6 sm:px-6">
            {empty ? (
              <div className="animate-fade-up py-6 text-center sm:py-10">
                <div className="mx-auto grid h-16 w-16 place-items-center rounded-2xl bg-white shadow-soft ring-1 ring-navy-100">
                  <Image src="/brand/faculty-emblem.png" alt="" width={48} height={41} />
                </div>
                <h1 className="mt-5 text-2xl font-extrabold text-navy-900 sm:text-3xl">{t.assistant.welcomeTitle}</h1>
                <p className="mx-auto mt-3 max-w-xl text-sm leading-7 text-navy-500">{t.assistant.welcomeText}</p>
                <p className="mt-8 text-xs font-extrabold tracking-wide text-navy-400">{t.assistant.suggestionsTitle}</p>
                <div className="mt-3 grid gap-2.5 text-start sm:grid-cols-2">
                  {t.assistant.suggestions.map((s) => (
                    <button
                      key={s}
                      type="button"
                      onClick={() => send(s)}
                      className="card card-hover flex items-start gap-3 px-4 py-3 text-start text-sm leading-6 font-semibold text-navy-700"
                    >
                      <Lightbulb className="mt-0.5 h-4 w-4 shrink-0 text-teal-500" aria-hidden />
                      {s}
                    </button>
                  ))}
                </div>
              </div>
            ) : (
              <div className="space-y-6">
                {messages.map((m) => (m.role === "user" ? <UserMessage key={m.id} message={m} /> : <AssistantMessage key={m.id} message={m} />))}
              </div>
            )}
          </div>
        </div>

        {/* Composer */}
        <div className="border-t border-navy-100 bg-white px-3 pt-3 pb-2 sm:px-5">
          <div className="mx-auto max-w-3xl">
            {attachments.length ? (
              <ul className="mb-2 flex flex-wrap gap-2" aria-label={t.assistant.attachedFiles}>
                {attachments.map((a) => (
                  <li key={a.id} className="inline-flex max-w-full items-center gap-2 rounded-xl bg-navy-50 py-1.5 ps-2.5 pe-1.5 text-xs font-bold text-navy-700 ring-1 ring-navy-100">
                    <FileText className="h-4 w-4 shrink-0 text-brand-600" aria-hidden />
                    <span className="max-w-48 truncate" dir="ltr">{a.file_name}</span>
                    {a.status === "uploading" ? <span className="text-navy-400 tabular-nums">{a.progress ?? 0}%</span> : null}
                    {a.status === "processing" ? <LoaderCircle className="h-3.5 w-3.5 animate-spin text-brand-500" aria-label={t.assistant.attachProcessing} /> : null}
                    {a.status === "ready" ? <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" aria-label={t.assistant.attachReady} /> : null}
                    {a.status === "failed" ? <TriangleAlert className="h-3.5 w-3.5 text-red-500" aria-label={t.assistant.attachFailed} /> : null}
                    <button type="button" onClick={() => removeAttachment(a.id)} aria-label={t.assistant.removeFile} className="rounded-md p-0.5 text-navy-400 hover:bg-white hover:text-red-600">
                      <X className="h-3.5 w-3.5" aria-hidden />
                    </button>
                  </li>
                ))}
              </ul>
            ) : null}
            <form
              onSubmit={(e) => {
                e.preventDefault();
                void send(input);
              }}
              className="flex items-end gap-2 rounded-2xl border border-navy-200 bg-white p-2 shadow-soft focus-within:border-brand-400 focus-within:ring-4 focus-within:ring-brand-100"
            >
              <input
                ref={fileRef}
                type="file"
                accept={ACCEPT_ATTR}
                className="hidden"
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  e.target.value = "";
                  if (f) void attach(f);
                }}
              />
              <button type="button" onClick={() => fileRef.current?.click()} disabled={busy} className="grid h-10 w-10 shrink-0 place-items-center rounded-xl text-navy-500 hover:bg-navy-50 hover:text-brand-700 disabled:opacity-40" aria-label={t.assistant.attach} title={`${t.assistant.attach} — ${t.assistant.fileTypesHint}`}>
                <Paperclip className="h-5 w-5" aria-hidden />
              </button>
              <textarea
                ref={textRef}
                value={input}
                onChange={(e) => setInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) {
                    e.preventDefault();
                    void send(input);
                  }
                }}
                rows={1}
                maxLength={4000}
                placeholder={t.assistant.placeholder}
                aria-label={t.assistant.placeholder}
                className="max-h-56 min-h-10 flex-1 resize-none bg-transparent px-1 py-2 text-[15px] leading-6 text-navy-900 placeholder:text-navy-400 focus:outline-none"
                dir="auto"
              />
              {busy ? (
                <button type="button" onClick={() => abortRef.current?.abort()} className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-navy-900 text-white hover:bg-navy-800" aria-label={t.assistant.stop}>
                  <CircleStop className="h-5 w-5" aria-hidden />
                </button>
              ) : (
                <button type="submit" disabled={!input.trim()} className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-brand-600 text-white shadow-soft hover:bg-brand-700 disabled:opacity-40" aria-label={t.assistant.send}>
                  <ArrowUp className="h-5 w-5" aria-hidden />
                </button>
              )}
            </form>
            <div className="mt-2 flex flex-wrap items-center justify-between gap-x-4 gap-y-1 px-1 text-[11px] leading-5 text-navy-400">
              <p className="flex items-start gap-1.5">
                <ShieldCheck className="mt-0.5 h-3.5 w-3.5 shrink-0 text-teal-600" aria-hidden />
                {t.assistant.disclaimer}
              </p>
              {configured && left !== null ? <p className="font-bold tabular-nums">{fmt(t.assistant.remaining, { n: left })}</p> : null}
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
