import "server-only";
import { createClient } from "@supabase/supabase-js";
import type { Database } from "@/lib/database.types";
import { publicEnv, serviceRoleKey } from "@/lib/env";

/**
 * Service-role client. BYPASSES Row Level Security – use only on the server,
 * only after the caller's permissions were verified with the user-scoped
 * client (e.g. via the `document_access` RPC), and never return its raw
 * results to the browser without filtering.
 */
export function createAdminClient() {
  const key = serviceRoleKey();
  if (!publicEnv.supabaseUrl || !key) {
    throw new Error("SUPABASE_SERVICE_ROLE_KEY is not configured");
  }
  return createClient<Database>(publicEnv.supabaseUrl, key, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}

export function hasAdminClient(): boolean {
  return Boolean(publicEnv.supabaseUrl && serviceRoleKey());
}
