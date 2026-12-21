import "server-only";
import { createAdminClient } from "@/lib/supabase/admin";

/** Start of "today" in Libya (Africa/Tripoli, UTC+2 all year) as an ISO timestamp. */
export function startOfLibyaDay(now = new Date()): string {
  const parts = new Intl.DateTimeFormat("en-CA", { timeZone: "Africa/Tripoli", year: "numeric", month: "2-digit", day: "2-digit" }).format(now);
  return new Date(`${parts}T00:00:00+02:00`).toISOString();
}

export async function dailyQuestionLimit(): Promise<number> {
  const admin = createAdminClient();
  const { data } = await admin.from("app_settings").select("value").eq("key", "ai_daily_question_limit").maybeSingle();
  const n = Number(data?.value ?? 60);
  return Number.isFinite(n) && n >= 0 ? n : 60;
}

export async function questionsToday(userId: string): Promise<number> {
  const admin = createAdminClient();
  const { count } = await admin
    .from("ai_messages")
    .select("id", { count: "exact", head: true })
    .eq("user_id", userId)
    .eq("role", "user")
    .gte("created_at", startOfLibyaDay());
  return count ?? 0;
}
