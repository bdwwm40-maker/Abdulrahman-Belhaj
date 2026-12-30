import "server-only";
import { headers } from "next/headers";
import { createAdminClient, hasAdminClient } from "@/lib/supabase/admin";
import type { Json } from "@/lib/database.types";

/**
 * Application-level audit events (sign-ins, downloads, role changes, AI
 * configuration…). Row-level data changes are additionally captured by the
 * database trigger `audit_row_change`. Audit writes never break the request.
 */
export async function logAudit(event: {
  actorId: string | null;
  action: string;
  entityType?: string;
  entityId?: string | null;
  summary?: string;
  metadata?: Record<string, unknown>;
}) {
  if (!hasAdminClient()) return;
  try {
    let ip: string | null = null;
    let userAgent: string | null = null;
    try {
      const h = await headers();
      ip = (h.get("x-forwarded-for") ?? h.get("x-real-ip") ?? "").split(",")[0]?.trim() || null;
      userAgent = h.get("user-agent")?.slice(0, 300) ?? null;
    } catch {
      // outside a request scope (e.g. background job)
    }
    const admin = createAdminClient();
    await admin.from("audit_logs").insert({
      actor_id: event.actorId,
      action: event.action,
      entity_type: event.entityType ?? null,
      entity_id: event.entityId ?? null,
      summary: event.summary ?? null,
      metadata: (event.metadata ?? {}) as { [key: string]: Json | undefined },
      ip,
      user_agent: userAgent,
    });
  } catch (err) {
    console.error("[audit] failed", err);
  }
}
