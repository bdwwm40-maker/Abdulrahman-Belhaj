import "server-only";
import { History } from "lucide-react";
import { getSessionUser } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { getI18n } from "@/lib/i18n/server";
import { ItemRow, resolveItems } from "./items";

/** The signed-in user's recently viewed items (overview widget). */
export async function RecentViews({ limit = 6 }: { limit?: number }) {
  const user = await getSessionUser();
  if (!user) return null;
  const { t, locale } = await getI18n();
  const supabase = await createClient();
  const { data } = await supabase
    .from("recent_views")
    .select("item_type, item_id, viewed_at")
    .eq("user_id", user.id)
    .order("viewed_at", { ascending: false })
    .limit(limit);
  const items = await resolveItems((data ?? []).map((v) => ({ item_type: v.item_type, item_id: v.item_id, at: v.viewed_at })), locale);
  if (!items.length) {
    return (
      <p className="flex items-center gap-2 px-5 py-8 text-sm text-navy-500">
        <History className="h-4 w-4" aria-hidden />
        {t.dashboard.emptyHistory}
      </p>
    );
  }
  return (
    <ul className="divide-y divide-navy-100">
      {items.map((item) => (
        <ItemRow key={`${item.type}:${item.id}`} item={item} t={t} locale={locale} atLabel={t.dashboard.viewedOn} />
      ))}
    </ul>
  );
}
