"use client";

import { useEffect, useId, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { BookOpen, GraduationCap, LoaderCircle, Search } from "lucide-react";
import { useI18n } from "@/lib/i18n/client";
import { cn } from "@/lib/utils";

type Suggestion = { type: "resource" | "course"; id: string; title: string; meta?: string };

export function SearchBar({
  action = "/search",
  defaultValue = "",
  size = "md",
  hidden,
  autoFocus,
  className,
}: {
  action?: string;
  defaultValue?: string;
  size?: "hero" | "md";
  hidden?: Record<string, string | undefined>;
  autoFocus?: boolean;
  className?: string;
}) {
  const { t } = useI18n();
  const router = useRouter();
  const [q, setQ] = useState(defaultValue);
  const [suggestions, setSuggestions] = useState<Suggestion[]>([]);
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(-1);
  const [loading, setLoading] = useState(false);
  const listId = useId();
  const boxRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const term = q.trim();
    if (term.length < 2) return;
    const ctrl = new AbortController();
    const timer = setTimeout(async () => {
      setLoading(true);
      try {
        const res = await fetch(`/api/search/suggest?q=${encodeURIComponent(term)}`, { signal: ctrl.signal });
        if (res.ok) {
          const data = (await res.json()) as { items: Suggestion[] };
          setSuggestions(data.items);
          setActive(-1);
        }
      } catch {
        // aborted or offline: keep previous suggestions
      } finally {
        setLoading(false);
      }
    }, 220);
    return () => {
      clearTimeout(timer);
      ctrl.abort();
    };
  }, [q]);

  useEffect(() => {
    const onDown = (e: MouseEvent) => {
      if (boxRef.current && !boxRef.current.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("mousedown", onDown);
    return () => document.removeEventListener("mousedown", onDown);
  }, []);

  const go = (s: Suggestion) => {
    setOpen(false);
    router.push(s.type === "resource" ? `/library/${s.id}` : `/courses/${s.id}`);
  };

  const hero = size === "hero";
  // Suggestions only apply while the box holds a real search term.
  const items = q.trim().length >= 2 ? suggestions : [];
  const showList = open && items.length > 0;

  return (
    <div ref={boxRef} className={cn("relative", className)}>
      <form
        action={action}
        method="get"
        role="search"
        onSubmit={(e) => {
          if (showList && active >= 0) {
            e.preventDefault();
            go(items[active]);
          }
        }}
        className={cn(
          "flex items-center gap-2 bg-white transition",
          hero
            ? "rounded-2xl p-2 shadow-2xl shadow-navy-950/30 ring-1 ring-white/20 focus-within:ring-4 focus-within:ring-brand-300/40"
            : "rounded-xl border border-navy-200 p-1.5 shadow-xs focus-within:border-brand-400 focus-within:ring-4 focus-within:ring-brand-100",
        )}
      >
        {hidden
          ? Object.entries(hidden).map(([k, v]) => (v ? <input key={k} type="hidden" name={k} value={v} /> : null))
          : null}
        <Search className={cn("shrink-0 text-navy-400", hero ? "ms-3 h-6 w-6" : "ms-2 h-5 w-5")} aria-hidden />
        <input
          name="q"
          value={q}
          autoFocus={autoFocus}
          onChange={(e) => {
            setQ(e.target.value);
            setOpen(true);
          }}
          onFocus={() => setOpen(true)}
          onKeyDown={(e) => {
            if (!showList) return;
            if (e.key === "ArrowDown") {
              e.preventDefault();
              setActive((i) => (i + 1) % items.length);
            } else if (e.key === "ArrowUp") {
              e.preventDefault();
              setActive((i) => (i <= 0 ? items.length - 1 : i - 1));
            } else if (e.key === "Escape") {
              setOpen(false);
            }
          }}
          placeholder={t.common.searchPlaceholder}
          aria-label={t.common.search}
          aria-autocomplete="list"
          aria-controls={listId}
          aria-expanded={showList}
          role="combobox"
          autoComplete="off"
          className={cn(
            "min-w-0 flex-1 bg-transparent text-navy-900 placeholder:text-navy-400 focus:outline-none",
            hero ? "h-12 text-base sm:text-lg" : "h-9 text-[15px]",
          )}
        />
        {loading ? <LoaderCircle className="h-4 w-4 shrink-0 animate-spin text-navy-300" aria-hidden /> : null}
        <button
          type="submit"
          className={cn(
            "shrink-0 rounded-xl bg-brand-600 font-bold text-white transition hover:bg-brand-700",
            hero ? "h-12 px-6 text-base sm:px-8" : "h-9 px-4 text-sm",
          )}
        >
          {t.common.search}
        </button>
      </form>
      {showList ? (
        <ul
          id={listId}
          role="listbox"
          className="absolute inset-x-0 top-full z-30 mt-2 max-h-80 animate-fade-in overflow-y-auto rounded-2xl border border-navy-100 bg-white p-1.5 text-start shadow-lift"
        >
          {items.map((s, i) => (
            <li key={`${s.type}-${s.id}`} role="option" aria-selected={i === active}>
              <button
                type="button"
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => go(s)}
                onMouseEnter={() => setActive(i)}
                className={cn("flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-start", i === active ? "bg-brand-50" : "hover:bg-navy-50")}
              >
                <span className={cn("grid h-8 w-8 shrink-0 place-items-center rounded-lg", s.type === "resource" ? "bg-brand-50 text-brand-600" : "bg-teal-50 text-teal-600")}>
                  {s.type === "resource" ? <BookOpen className="h-4 w-4" aria-hidden /> : <GraduationCap className="h-4 w-4" aria-hidden />}
                </span>
                <span className="min-w-0">
                  <span className="block truncate text-sm font-bold text-navy-900">{s.title}</span>
                  {s.meta ? <span className="block truncate text-xs text-navy-500">{s.meta}</span> : null}
                </span>
              </button>
            </li>
          ))}
        </ul>
      ) : null}
    </div>
  );
}
