import type { Metadata } from "next";
import { History, Trash2, X } from "lucide-react";
import { requireUser } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { getI18n } from "@/lib/i18n/server";
import { DashHeader, Panel } from "@/components/dashboard/header";
import { ItemRow, resolveItems } from "@/components/dashboard/items";
import { ConfirmSubmit } from "@/components/dashboard/confirm-submit";
import { EmptyState } from "@/components/ui/misc";
import { SubmitButton } from "@/components/ui/submit-button";
import { clearRecentViews, removeRecentView } from "../actions";

export const metadata: Metadata = { title: "History" };

export default async function HistoryPage() {
  const user = await requireUser("/dashboard/history");
  const { t, locale } = await getI18n();
  const supabase = await createClient();
  const { data } = await supabase
    .from("recent_views")
    .select("item_type, item_id, viewed_at")
    .eq("user_id", user.id)
    .order("viewed_at", { ascending: false })
    .limit(100);
  const items = await resolveItems((data ?? []).map((v) => ({ item_type: v.item_type, item_id: v.item_id, at: v.viewed_at })), locale);

  return (
    <div>
      <DashHeader
        title={t.dashboard.history}
        actions={
          items.length ? (
            <form action={clearRecentViews}>
              <ConfirmSubmit message={t.common.confirmDelete} variant="outline">
                <Trash2 className="h-4 w-4" aria-hidden />
                {t.common.delete}
              </ConfirmSubmit>
            </form>
          ) : null
        }
      />
      {items.length === 0 ? (
        <EmptyState icon={History} title={t.dashboard.emptyHistory} />
      ) : (
        <Panel>
          <ul className="divide-y divide-navy-100">
            {items.map((item) => (
              <ItemRow
                key={`${item.type}:${item.id}`}
                item={item}
                t={t}
                locale={locale}
                atLabel={t.dashboard.viewedOn}
                action={
                  <form action={removeRecentView}>
                    <input type="hidden" name="item_type" value={item.type} />
                    <input type="hidden" name="item_id" value={item.id} />
                    <SubmitButton variant="ghost" size="icon" aria-label={t.dashboard.removeFromList} title={t.dashboard.removeFromList}>
                      <X className="h-4 w-4" aria-hidden />
                    </SubmitButton>
                  </form>
                }
              />
            ))}
          </ul>
        </Panel>
      )}
    </div>
  );
}
