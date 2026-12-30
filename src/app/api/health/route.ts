import { NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";
import { embeddingConfig, isSupabaseConfigured, llmConfig, publicEnv } from "@/lib/env";

export const dynamic = "force-dynamic";

/** Liveness/readiness probe. Reports configuration booleans only, never secrets. */
export async function GET() {
  let database = false;
  if (isSupabaseConfigured()) {
    try {
      const client = createClient(publicEnv.supabaseUrl!, publicEnv.supabaseAnonKey!, { auth: { persistSession: false } });
      const { error } = await client.from("departments").select("id", { head: true, count: "exact" });
      database = !error;
    } catch {
      database = false;
    }
  }
  const body = {
    ok: database,
    database,
    llm: llmConfig().configured,
    embeddings: embeddingConfig().configured,
    time: new Date().toISOString(),
  };
  return NextResponse.json(body, { status: database ? 200 : 503, headers: { "Cache-Control": "no-store" } });
}
