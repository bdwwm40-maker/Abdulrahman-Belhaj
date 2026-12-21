"use client";

export type UploadPurpose = "library" | "materials" | "chat" | "cover" | "article";
export type UploadedDocument = { id: string; file_name: string; size_bytes: number; file_ext: string; index_status: string };

export class UploadError extends Error {
  constructor(public code: string) {
    super(code);
  }
}

async function sign(purpose: UploadPurpose, file: File) {
  const res = await fetch("/api/upload/sign", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ purpose, fileName: file.name, size: file.size }),
  });
  const json = await res.json().catch(() => ({}));
  if (!res.ok) throw new UploadError(json.error ?? "sign_failed");
  return json as { bucket: string; path: string; token: string; signedUrl: string };
}

/** PUT the file to the signed URL with progress reporting. */
function put(url: string, file: File, onProgress?: (pct: number) => void): Promise<void> {
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open("PUT", url);
    xhr.setRequestHeader("Content-Type", file.type || "application/octet-stream");
    xhr.setRequestHeader("x-upsert", "false");
    xhr.setRequestHeader("cache-control", "max-age=3600");
    const anon = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ?? process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
    if (anon) xhr.setRequestHeader("apikey", anon);
    xhr.upload.onprogress = (e) => {
      if (e.lengthComputable && onProgress) onProgress(Math.round((e.loaded / e.total) * 100));
    };
    xhr.onload = () => (xhr.status >= 200 && xhr.status < 300 ? resolve() : reject(new UploadError(`upload_${xhr.status}`)));
    xhr.onerror = () => reject(new UploadError("network"));
    xhr.send(file);
  });
}

/** Upload a document (PDF/DOCX/PPTX) and register it; the server validates its bytes and indexes it. */
export async function uploadDocument(
  file: File,
  purpose: "library" | "materials" | "chat",
  opts: { conversationId?: string; onProgress?: (pct: number) => void } = {},
): Promise<UploadedDocument> {
  const s = await sign(purpose, file);
  await put(s.signedUrl, file, opts.onProgress);
  const res = await fetch("/api/documents", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ bucket: s.bucket, path: s.path, fileName: file.name, conversationId: opts.conversationId }),
  });
  const json = await res.json().catch(() => ({}));
  if (!res.ok) throw new UploadError(json.error ?? "finalize_failed");
  return json.document as UploadedDocument;
}

/** Upload an image (cover / article media). Returns the storage path; the saving action verifies it. */
export async function uploadImage(file: File, purpose: "cover" | "article", onProgress?: (pct: number) => void): Promise<string> {
  const s = await sign(purpose, file);
  await put(s.signedUrl, file, onProgress);
  return s.path;
}

export async function waitForIndex(documentId: string, timeoutMs = 120_000): Promise<string> {
  const start = Date.now();
  let delay = 1200;
  while (Date.now() - start < timeoutMs) {
    const res = await fetch(`/api/documents/${documentId}`, { cache: "no-store" });
    if (res.ok) {
      const { document } = (await res.json()) as { document: { index_status: string } };
      if (["ready", "failed", "unsupported"].includes(document.index_status)) return document.index_status;
    }
    await new Promise((r) => setTimeout(r, delay));
    delay = Math.min(delay * 1.4, 5000);
  }
  return "processing";
}
