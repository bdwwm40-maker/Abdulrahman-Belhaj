import "server-only";
import type { PostgrestError } from "@supabase/supabase-js";
import { revalidatePath } from "next/cache";
import { unstable_rethrow } from "next/navigation";
import { createAdminClient, hasAdminClient } from "@/lib/supabase/admin";
import { sniffImage } from "@/lib/documents/validate";
import { ownsPath } from "@/lib/documents/storage";
import { redirectWith } from "@/lib/flash";

/**
 * Runs a server action body and always ends with a redirect carrying a flash
 * code: `?ok=<code>` on success, `?err=<code>` on failure. Database rules (RLS,
 * workflow triggers) remain the real authority; this only shapes the response.
 */
export async function runAction(
  fallbackPath: string,
  body: () => Promise<{ ok: string; path?: string }>,
): Promise<never> {
  let result: { ok: string; path?: string } | null = null;
  let code = "failed";
  try {
    result = await body();
  } catch (e) {
    unstable_rethrow(e);
    if (e instanceof ActionError) code = e.code;
    else console.error("[action]", e);
  }
  if (result) {
    // Pages are rendered per request; this refreshes the client router cache.
    revalidatePath("/", "layout");
    redirectWith(result.path ?? fallbackPath, { ok: result.ok });
  }
  redirectWith(fallbackPath, { err: code });
}

/* ---------------------------------------------------------------------------
 * Small, strict FormData readers for server actions. Every value is trimmed,
 * length-capped and converted; empty strings become null so optional columns
 * are cleared instead of storing "".
 * ------------------------------------------------------------------------- */

export function str(fd: FormData, key: string, max = 2000): string | null {
  const v = fd.get(key);
  if (typeof v !== "string") return null;
  const s = v.trim().slice(0, max);
  return s.length ? s : null;
}

export function req(fd: FormData, key: string, max = 2000): string {
  const s = str(fd, key, max);
  if (!s) throw new ActionError("invalid");
  return s;
}

export function int(fd: FormData, key: string, min?: number, max?: number): number | null {
  const s = str(fd, key, 20);
  if (s === null) return null;
  const n = Number.parseInt(s, 10);
  if (!Number.isFinite(n)) throw new ActionError("invalid");
  if ((min !== undefined && n < min) || (max !== undefined && n > max)) throw new ActionError("invalid");
  return n;
}

export function bool(fd: FormData, key: string): boolean {
  const v = fd.get(key);
  return v === "on" || v === "true" || v === "1";
}

export function uuid(fd: FormData, key: string): string | null {
  const s = str(fd, key, 64);
  if (s === null) return null;
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(s)) throw new ActionError("invalid");
  return s;
}

export function oneOf<T extends string>(fd: FormData, key: string, allowed: readonly T[], fallback?: T): T {
  const s = str(fd, key, 64);
  if (s && (allowed as readonly string[]).includes(s)) return s as T;
  if (fallback !== undefined) return fallback;
  throw new ActionError("invalid");
}

/** One entry per line (authors, references). */
export function lines(fd: FormData, key: string, maxItems = 30, maxLen = 300): string[] {
  const s = str(fd, key, maxItems * (maxLen + 2));
  if (!s) return [];
  return s
    .split(/\r?\n/)
    .map((x) => x.trim().slice(0, maxLen))
    .filter(Boolean)
    .slice(0, maxItems);
}

/** Comma / Arabic comma / newline separated list (keywords, tags). */
export function list(fd: FormData, key: string, maxItems = 25, maxLen = 60): string[] {
  const s = str(fd, key, maxItems * (maxLen + 2));
  if (!s) return [];
  const seen = new Set<string>();
  const out: string[] = [];
  for (const raw of s.split(/[,،\n]/)) {
    const x = raw.trim().slice(0, maxLen);
    if (x && !seen.has(x.toLowerCase())) {
      seen.add(x.toLowerCase());
      out.push(x);
    }
  }
  return out.slice(0, maxItems);
}

export function httpUrl(fd: FormData, key: string): string | null {
  const s = str(fd, key, 1000);
  if (!s) return null;
  try {
    const u = new URL(s);
    if (u.protocol !== "http:" && u.protocol !== "https:") throw new Error("protocol");
    return u.toString();
  } catch {
    throw new ActionError("invalid");
  }
}

/**
 * URL slug restricted to [a-z0-9-] (the database check). Arabic titles have no
 * Latin letters, so a short unique fallback keeps the URL valid and stable.
 */
export function latinSlug(input: string | null, prefix: string): string {
  const s = (input ?? "")
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 70)
    .replace(/-+$/g, "");
  if (s.length >= 3) return s;
  return `${prefix}-${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;
}

export function hexColor(fd: FormData, key: string, fallback: string): string {
  const s = str(fd, key, 9);
  return s && /^#[0-9a-fA-F]{6}$/.test(s) ? s : fallback;
}

/** A thrown flash code: caught by `runAction` and turned into ?err=code. */
export class ActionError extends Error {
  constructor(public code: string) {
    super(code);
  }
}

/** Maps Postgres / PostgREST errors to user-facing flash codes. */
export function dbErrorCode(error: PostgrestError | { code?: string; message?: string } | null): string {
  if (!error) return "failed";
  switch (error.code) {
    case "42501":
      return "forbidden";
    case "23505":
      return "slug_taken";
    case "23503":
    case "23514":
    case "22P02":
    case "22001":
    case "23502":
      return "invalid";
    case "PGRST116":
      return "not_found";
    default:
      return "failed";
  }
}

export function check(error: PostgrestError | null): void {
  if (error) {
    console.error("[action]", error.code, error.message);
    throw new ActionError(dbErrorCode(error));
  }
}

/**
 * Verifies an uploaded cover / article image before it is linked: the path
 * must sit under the uploader's folder and the stored bytes must really be an
 * image (the browser-supplied content type is not trusted). Invalid objects
 * are removed.
 */
export async function verifyImagePath(userId: string, bucket: "covers" | "article-media", path: string | null): Promise<string | null> {
  if (!path) return null;
  if (!ownsPath(userId, path)) throw new ActionError("image_invalid");
  if (!hasAdminClient()) throw new ActionError("failed");
  const admin = createAdminClient();
  const { data, error } = await admin.storage.from(bucket).download(path);
  if (error || !data) throw new ActionError("image_invalid");
  const head = new Uint8Array(await data.slice(0, 32).arrayBuffer());
  if (!sniffImage(head)) {
    await admin.storage.from(bucket).remove([path]);
    throw new ActionError("image_invalid");
  }
  return path;
}

/**
 * A document may only be linked to a resource / material by its uploader or an
 * editor (RLS on `documents` only returns such rows) and only from the
 * matching private bucket.
 */
export async function verifyDocument(
  supabase: Awaited<ReturnType<typeof import("@/lib/supabase/server").createClient>>,
  documentId: string | null,
  bucket: "library" | "materials",
): Promise<string | null> {
  if (!documentId) return null;
  const { data } = await supabase.from("documents").select("id, bucket, scope").eq("id", documentId).maybeSingle();
  if (!data || data.bucket !== bucket || data.scope === "chat") throw new ActionError("file_invalid");
  return data.id;
}

/**
 * Deletes a library / course file (storage object + row, chunks cascade) once
 * nothing links to it any more. Called after a resource or material is deleted
 * or its file replaced.
 */
export async function releaseDocument(documentId: string | null | undefined) {
  if (!documentId || !hasAdminClient()) return;
  const admin = createAdminClient();
  const [r, m] = await Promise.all([
    admin.from("resources").select("id", { count: "exact", head: true }).eq("document_id", documentId),
    admin.from("materials").select("id", { count: "exact", head: true }).eq("document_id", documentId),
  ]);
  if ((r.count ?? 0) + (m.count ?? 0) > 0) return;
  const { data: doc } = await admin.from("documents").select("bucket, storage_path, scope").eq("id", documentId).maybeSingle();
  if (!doc || doc.scope === "chat") return;
  await admin.storage.from(doc.bucket).remove([doc.storage_path]).catch(() => undefined);
  await admin.from("documents").delete().eq("id", documentId);
}

/** Removes a previously linked public image when it is replaced or cleared. */
export async function removeImage(bucket: "covers" | "article-media", path: string | null | undefined) {
  if (!path || !hasAdminClient()) return;
  await createAdminClient().storage.from(bucket).remove([path]).catch(() => undefined);
}
