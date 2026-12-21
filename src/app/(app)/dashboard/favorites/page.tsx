import type { Metadata } from "next";
import { Heart, Library, X } from "lucide-react";
import { requireUser } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { getI18n } from "@/lib/i18n/server";
import { param } from "@/lib/utils";
import { DashHeader, Panel } from "@/components/dashboard/header";
import { ItemRow, resolveItems, type ItemType } from "@/components/dashboard/items";
import { EmptyState } from "@/components/ui/misc";
import { LinkButton } from "@/components/ui/button";
import { SubmitButton } from "@/components/ui/submit-button";
import { removeFavorite } from "../actions";
import Link from "next/link";
import { cn } from "@/lib/utils";

export const metadata: Metadata = { title: "Favorites" };

const TYPES: ItemType[] = ["resource", "material", "course", "article"];

export default async function FavoritesPage({ searchParams }: PageProps<"/dashboard/favorites">) {
  const sp = await searchParams;
  const user = await requireUser("/dashboard/favorites");
  const { t, locale } = await getI18n();
  const supabase = await createClient();
  const type = TYPES.find((x) => x === param(sp, "type"));

  let query = supabase.from("favorites").select("item_type, item_id, created_at").eq("user_id", user.id).order("created_at", { ascending: false }).limit(200);
  if (type) query = query.eq("item_type", type);
  const { data } = await query;
  const items = await resolveItems((data ?? []).map((f) => ({ item_type: f.item_type, item_id: f.item_id, at: f.created_at })), locale);

  return (
    <div>
      <DashHeader title={t.dashboard.favorites} />
      <div className="mb-4 flex flex-wrap gap-2" role="tablist">
        {[undefined, ...TYPES].map((x) => (
          <Link
            key={x ?? "all"}
            href={x ? `/dashboard/favorites?type=${x}` : "/dashboard/favorites"}
            role="tab"
            aria-selected={type === x}
            className={cn(
              "rounded-full px-4 py-1.5 text-sm font-bold transition",
              type === x ? "bg-navy-900 text-white" : "bg-white text-navy-600 ring-1 ring-navy-100 hover:bg-navy-50",
            )}
          >
            {x ? t.dashboard.itemTypes[x] : t.common.all}
          </Link>
        ))}
      </div>
      {items.length === 0 ? (
        <EmptyState
          icon={Heart}
          title={t.dashboard.emptyFavorites}
          action={
            <LinkButton href="/library">
              <Library className="h-4 w-4" aria-hidden />
              {t.dashboard.browseLibrary}
            </LinkButton>
          }
        />
      ) : (
        <Panel>
          <ul className="divide-y divide-navy-100">
            {items.map((item) => (
              <ItemRow
                key={`${item.type}:${item.id}`}
                item={item}
                t={t}
                locale={locale}
                action={
                  <form action={removeFavorite}>
                    <input type="hidden" name="item_type" value={item.type} />
                    <input type="hidden" name="item_id" value={item.id} />
                    <SubmitButton variant="ghost" size="sm" aria-label={t.common.removeFavorite} title={t.common.removeFavorite}>
                      <X className="h-4 w-4" aria-hidden />
                      <span className="hidden sm:inline">{t.dashboard.removeFromList}</span>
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
