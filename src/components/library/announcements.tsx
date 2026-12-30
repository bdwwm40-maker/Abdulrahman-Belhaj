import { Megaphone, Pin } from "lucide-react";
import type { Announcement } from "@/lib/data";
import type { Dictionary, Locale } from "@/lib/i18n";
import { formatDate } from "@/lib/utils";

export function AnnouncementList({
  items,
  t,
  locale,
  emptyText,
}: {
  items: Announcement[];
  t: Dictionary;
  locale: Locale;
  emptyText?: string;
}) {
  if (!items.length) {
    return <p className="rounded-2xl border border-dashed border-navy-200 px-4 py-8 text-center text-sm text-navy-500">{emptyText ?? t.home.noAnnouncements}</p>;
  }
  return (
    <ol className="relative space-y-3">
      {items.map((a) => (
        <li key={a.id} className="card p-4">
          <div className="flex items-start gap-3">
            <span className={`mt-0.5 grid h-9 w-9 shrink-0 place-items-center rounded-xl ${a.is_pinned ? "bg-amber-50 text-amber-600" : "bg-teal-50 text-teal-600"}`}>
              {a.is_pinned ? <Pin className="h-4 w-4" aria-hidden /> : <Megaphone className="h-4 w-4 rtl:-scale-x-100" aria-hidden />}
            </span>
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
                <h3 className="text-[15px] font-bold text-navy-900">{a.title}</h3>
                {a.is_pinned ? <span className="text-[11px] font-bold text-amber-600">{t.manage.pinned}</span> : null}
              </div>
              {a.body ? <p className="mt-1 text-sm leading-6 whitespace-pre-line text-navy-600">{a.body}</p> : null}
              <p className="mt-2 text-xs font-semibold text-navy-400">
                {formatDate(a.published_at, locale)}
                {a.author_display ? ` · ${a.author_display}` : ""}
              </p>
            </div>
          </div>
        </li>
      ))}
    </ol>
  );
}
