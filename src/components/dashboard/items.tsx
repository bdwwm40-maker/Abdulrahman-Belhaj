import "server-only";
import Link from "next/link";
import { BookOpen, FileText, GraduationCap, Newspaper, type LucideIcon } from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import type { Dictionary, Locale } from "@/lib/i18n";
import { pick } from "@/lib/i18n";
import { formatDate } from "@/lib/utils";
import { BookCover } from "@/components/library/book-cover";

export type ItemType = "resource" | "material" | "course" | "article";
export type ItemRef = { item_type: string; item_id: string; at: string };

export type ResolvedItem = {
  type: ItemType;
  id: string;
  title: string;
  subtitle: string | null;
  href: string;
  coverPath?: string | null;
  at: string;
};

const ICONS: Record<ItemType, LucideIcon> = {
  resource: BookOpen,
  material: FileText,
  course: GraduationCap,
  article: Newspaper,
};

/**
 * Resolves (type, id) references from favorites / recent views to display
 * rows in four queries. Everything goes through RLS, so items the user may no
 * longer see (unpublished, staff-only) silently drop out.
 */
export async function resolveItems(refs: ItemRef[], locale: Locale): Promise<ResolvedItem[]> {
  if (!refs.length) return [];
  const supabase = await createClient();
  const ids = (type: ItemType) => refs.filter((r) => r.item_type === type).map((r) => r.item_id);
  const [res, mat, crs, art] = await Promise.all([
    ids("resource").length
      ? supabase.from("resources").select("id, title, title_en, authors, cover_path").in("id", ids("resource"))
      : Promise.resolve({ data: [] }),
    ids("material").length
      ? supabase.from("materials").select("id, title, course_id, courses(code, name_ar, name_en)").in("id", ids("material"))
      : Promise.resolve({ data: [] }),
    ids("course").length
      ? supabase.from("courses").select("id, code, name_ar, name_en, instructor_name").in("id", ids("course"))
      : Promise.resolve({ data: [] }),
    ids("article").length
      ? supabase.from("articles").select("id, slug, title, author_display").in("id", ids("article"))
      : Promise.resolve({ data: [] }),
  ]);

  const map = new Map<string, Omit<ResolvedItem, "at">>();
  for (const r of res.data ?? []) {
    map.set(`resource:${r.id}`, {
      type: "resource",
      id: r.id,
      title: locale === "en" && r.title_en ? r.title_en : r.title,
      subtitle: (r.authors ?? []).join("، ") || null,
      href: `/library/${r.id}`,
      coverPath: r.cover_path,
    });
  }
  for (const m of mat.data ?? []) {
    const c = m.courses as { code: string; name_ar: string; name_en: string } | null;
    map.set(`material:${m.id}`, {
      type: "material",
      id: m.id,
      title: m.title,
      subtitle: c ? `${c.code} · ${pick(locale, c.name_ar, c.name_en)}` : null,
      href: `/courses/${m.course_id}#m-${m.id}`,
    });
  }
  for (const c of crs.data ?? []) {
    map.set(`course:${c.id}`, {
      type: "course",
      id: c.id,
      title: `${c.code} · ${pick(locale, c.name_ar, c.name_en)}`,
      subtitle: c.instructor_name,
      href: `/courses/${c.id}`,
    });
  }
  for (const a of art.data ?? []) {
    map.set(`article:${a.id}`, {
      type: "article",
      id: a.id,
      title: a.title,
      subtitle: a.author_display,
      href: `/articles/${a.slug}`,
    });
  }

  return refs.flatMap((r) => {
    const item = map.get(`${r.item_type}:${r.item_id}`);
    return item ? [{ ...item, at: r.at }] : [];
  });
}

export function ItemRow({
  item,
  t,
  locale,
  atLabel,
  action,
}: {
  item: ResolvedItem;
  t: Dictionary;
  locale: Locale;
  atLabel?: string;
  action?: React.ReactNode;
}) {
  const Icon = ICONS[item.type];
  return (
    <li className="flex items-center gap-4 px-5 py-3.5">
      {item.type === "resource" ? (
        <BookCover className="w-11 shrink-0" size="sm" title={item.title} coverPath={item.coverPath ?? null} />
      ) : (
        <span className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-brand-50 text-brand-600">
          <Icon className="h-5 w-5" aria-hidden />
        </span>
      )}
      <div className="min-w-0 flex-1">
        <Link href={item.href} className="line-clamp-1 font-bold text-navy-900 hover:text-brand-700">
          {item.title}
        </Link>
        <p className="mt-0.5 line-clamp-1 text-xs text-navy-500">
          <span className="font-bold text-brand-600">{t.dashboard.itemTypes[item.type]}</span>
          {item.subtitle ? ` · ${item.subtitle}` : ""}
          {atLabel ? ` · ${atLabel.replace("{date}", formatDate(item.at, locale))}` : ""}
        </p>
      </div>
      {action}
    </li>
  );
}
