import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { getSessionUser } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { ASSISTANT_MODES } from "@/lib/ai/prompts";

export async function GET() {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  const supabase = await createClient();
  const { data } = await supabase.from("ai_conversations").select("id, title, mode, course_id, updated_at").order("updated_at", { ascending: false }).limit(100);
  return NextResponse.json({ conversations: data ?? [] });
}

const createSchema = z.object({
  title: z.string().trim().max(120).optional(),
  mode: z.enum(ASSISTANT_MODES).default("explain"),
  courseId: z.string().uuid().nullish(),
});

/** Creates an empty conversation (used when a file is attached before the first question). */
export async function POST(request: NextRequest) {
  const user = await getSessionUser();
  if (!user) return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  const parsed = createSchema.safeParse(await request.json().catch(() => ({})));
  if (!parsed.success) return NextResponse.json({ error: "invalid_request" }, { status: 400 });
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("ai_conversations")
    .insert({ user_id: user.id, title: parsed.data.title ?? "", mode: parsed.data.mode, course_id: parsed.data.courseId ?? null })
    .select("id, title, mode, course_id, updated_at")
    .single();
  if (error || !data) return NextResponse.json({ error: "failed" }, { status: 500 });
  return NextResponse.json({ conversation: data }, { status: 201 });
}
