"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";
import { getSessionUser } from "@/lib/auth";

const itemSchema = z.object({
  itemType: z.enum(["resource", "material", "course", "article"]),
  itemId: z.string().uuid(),
});

export async function toggleFavoriteAction(input: { itemType: string; itemId: string }): Promise<{ ok: boolean; favorited?: boolean; error?: string }> {
  const parsed = itemSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: "invalid" };
  const user = await getSessionUser();
  if (!user) return { ok: false, error: "auth" };

  const supabase = await createClient();
  const { data: existing } = await supabase
    .from("favorites")
    .select("item_id")
    .eq("user_id", user.id)
    .eq("item_type", parsed.data.itemType)
    .eq("item_id", parsed.data.itemId)
    .maybeSingle();

  if (existing) {
    await supabase
      .from("favorites")
      .delete()
      .eq("user_id", user.id)
      .eq("item_type", parsed.data.itemType)
      .eq("item_id", parsed.data.itemId);
    revalidatePath("/dashboard/favorites");
    return { ok: true, favorited: false };
  }
  const { error } = await supabase
    .from("favorites")
    .insert({ user_id: user.id, item_type: parsed.data.itemType, item_id: parsed.data.itemId });
  if (error) return { ok: false, error: "db" };
  revalidatePath("/dashboard/favorites");
  return { ok: true, favorited: true };
}

export async function trackViewAction(input: { itemType: string; itemId: string }) {
  const parsed = itemSchema.safeParse(input);
  if (!parsed.success) return;
  const supabase = await createClient();
  await supabase.rpc("track_view", { p_item_type: parsed.data.itemType, p_item_id: parsed.data.itemId });
}
