"use client";

import { useEffect, useRef, useState, type RefObject } from "react";
import { CheckCircle2, FileText, ImagePlus, LoaderCircle, TriangleAlert, Upload, X } from "lucide-react";
import { useI18n } from "@/lib/i18n/client";
import { ACCEPT_ATTR } from "@/lib/documents/validate";
import { uploadDocument, uploadImage, waitForIndex, UploadError } from "@/lib/upload-client";
import { cn } from "@/lib/utils";

type DocState = { id: string; file_name: string; status: string } | null;

/**
 * While a file is still uploading its id is not in the hidden input yet, so a
 * submit would save the form without it. Hold the surrounding form until the
 * upload settles and tell the user why.
 */
function useHoldSubmitWhile(busy: boolean, anchor: RefObject<HTMLElement | null>, onBlocked: () => void) {
  const blocked = useRef(onBlocked);
  useEffect(() => {
    blocked.current = onBlocked;
  });
  useEffect(() => {
    const form = anchor.current?.closest("form");
    if (!form || !busy) return;
    const hold = (e: SubmitEvent) => {
      e.preventDefault();
      blocked.current();
    };
    form.addEventListener("submit", hold);
    return () => form.removeEventListener("submit", hold);
  }, [busy, anchor]);
}

/**
 * Uploads a document straight to private storage (signed URL), registers it
 * (server validates the bytes) and keeps the resulting document id in a
 * hidden input so the surrounding server-action form can link it.
 */
export function DocumentUploadField({
  name,
  purpose,
  current,
  hint,
}: {
  name: string;
  purpose: "library" | "materials";
  current?: DocState;
  hint?: string;
}) {
  const { t } = useI18n();
  const [doc, setDoc] = useState<DocState>(current ?? null);
  const [progress, setProgress] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);
  const input = useRef<HTMLInputElement>(null);
  const root = useRef<HTMLDivElement>(null);
  useHoldSubmitWhile(progress !== null, root, () => setError(t.dashboard.waitUpload));

  const onFile = async (file: File) => {
    setError(null);
    setProgress(0);
    try {
      const uploaded = await uploadDocument(file, purpose, { onProgress: setProgress });
      setDoc({ id: uploaded.id, file_name: uploaded.file_name, status: uploaded.index_status });
      setProgress(null);
      const status = await waitForIndex(uploaded.id, 90_000);
      setDoc((d) => (d && d.id === uploaded.id ? { ...d, status } : d));
    } catch (err) {
      setProgress(null);
      const code = err instanceof UploadError ? err.code : "failed";
      setError((t.flash as Record<string, string>)[`upload_${code}`] ?? t.flash.upload_failed);
    }
  };

  const statusLabel = (t.enums.indexStatus as Record<string, string>)[doc?.status ?? ""] ?? doc?.status;

  return (
    <div ref={root}>
      <input type="hidden" name={name} value={doc?.id ?? ""} />
      <input
        ref={input}
        type="file"
        accept={ACCEPT_ATTR}
        className="sr-only"
        tabIndex={-1}
        onChange={(e) => {
          const f = e.target.files?.[0];
          e.target.value = "";
          if (f) void onFile(f);
        }}
      />
      {doc ? (
        <div className="flex flex-wrap items-center gap-3 rounded-xl border border-navy-100 bg-navy-50/60 px-4 py-3">
          <FileText className="h-5 w-5 shrink-0 text-brand-600" aria-hidden />
          <div className="min-w-0 flex-1">
            <p className="truncate text-sm font-bold text-navy-900" dir="ltr">{doc.file_name}</p>
            <p className="mt-0.5 flex items-center gap-1.5 text-xs font-semibold text-navy-500">
              {doc.status === "ready" ? <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" aria-hidden /> : null}
              {doc.status === "pending" || doc.status === "processing" ? <LoaderCircle className="h-3.5 w-3.5 animate-spin text-brand-500" aria-hidden /> : null}
              {doc.status === "failed" || doc.status === "unsupported" ? <TriangleAlert className="h-3.5 w-3.5 text-amber-600" aria-hidden /> : null}
              {statusLabel}
            </p>
          </div>
          <button type="button" onClick={() => input.current?.click()} className="rounded-lg px-3 py-1.5 text-xs font-bold text-brand-700 hover:bg-white">
            {t.manage.replaceFile}
          </button>
          <button type="button" onClick={() => setDoc(null)} className="rounded-lg p-1.5 text-navy-400 hover:bg-white hover:text-red-600" aria-label={t.common.delete}>
            <X className="h-4 w-4" aria-hidden />
          </button>
        </div>
      ) : (
        <button
          type="button"
          onClick={() => input.current?.click()}
          disabled={progress !== null}
          className="flex w-full flex-col items-center gap-2 rounded-2xl border-2 border-dashed border-navy-200 bg-white px-4 py-6 text-sm font-bold text-navy-600 transition hover:border-brand-300 hover:bg-brand-50/40 disabled:cursor-wait"
        >
          {progress !== null ? (
            <>
              <LoaderCircle className="h-6 w-6 animate-spin text-brand-500" aria-hidden />
              <span>{t.common.uploading} {progress}%</span>
              <span className="h-1.5 w-48 overflow-hidden rounded-full bg-navy-100">
                <span className="block h-full rounded-full bg-brand-500 transition-all" style={{ width: `${progress}%` }} />
              </span>
            </>
          ) : (
            <>
              <Upload className="h-6 w-6 text-brand-500" aria-hidden />
              <span>{t.common.upload}</span>
              <span className="text-xs font-medium text-navy-400">PDF · DOCX · PPTX</span>
            </>
          )}
        </button>
      )}
      {hint ? <p className="mt-1.5 text-xs leading-5 text-navy-500">{hint}</p> : null}
      {error ? <p className="mt-1.5 text-xs font-semibold text-red-600">{error}</p> : null}
    </div>
  );
}

/** Uploads an image (cover / article illustration) to its public bucket and keeps the path in a hidden input. */
export function ImageUploadField({ name, purpose, currentUrl, currentPath }: { name: string; purpose: "cover" | "article"; currentUrl?: string | null; currentPath?: string | null }) {
  const { t } = useI18n();
  const [path, setPath] = useState(currentPath ?? "");
  const [preview, setPreview] = useState<string | null>(currentUrl ?? null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const input = useRef<HTMLInputElement>(null);
  const root = useRef<HTMLDivElement>(null);
  useHoldSubmitWhile(busy, root, () => setError(t.dashboard.waitUpload));

  return (
    <div ref={root} className="flex items-center gap-4">
      <input type="hidden" name={name} value={path} />
      <input
        ref={input}
        type="file"
        accept="image/jpeg,image/png,image/webp"
        className="sr-only"
        tabIndex={-1}
        onChange={async (e) => {
          const f = e.target.files?.[0];
          e.target.value = "";
          if (!f) return;
          setError(null);
          setBusy(true);
          try {
            const p = await uploadImage(f, purpose);
            setPath(p);
            setPreview(URL.createObjectURL(f));
          } catch {
            setError(t.flash.upload_failed);
          } finally {
            setBusy(false);
          }
        }}
      />
      <button
        type="button"
        onClick={() => input.current?.click()}
        className={cn(
          "relative grid h-28 w-20 shrink-0 place-items-center overflow-hidden rounded-xl border-2 border-dashed border-navy-200 bg-navy-50 text-navy-400 hover:border-brand-300",
          preview && "border-solid border-navy-100",
        )}
        aria-label={t.manage.coverImage}
      >
        {/* eslint-disable-next-line @next/next/no-img-element */}
        {preview ? <img src={preview} alt="" className="absolute inset-0 h-full w-full object-cover" /> : <ImagePlus className="h-6 w-6" aria-hidden />}
        {busy ? (
          <span className="absolute inset-0 grid place-items-center bg-white/70">
            <LoaderCircle className="h-5 w-5 animate-spin text-brand-500" aria-hidden />
          </span>
        ) : null}
      </button>
      <div className="text-xs leading-5 text-navy-500">
        <p>JPG · PNG · WebP — 5 MB</p>
        {path ? (
          <button
            type="button"
            className="mt-1 font-bold text-red-600 hover:underline"
            onClick={() => {
              setPath("");
              setPreview(null);
            }}
          >
            {t.common.delete}
          </button>
        ) : null}
        {error ? <p className="mt-1 font-semibold text-red-600">{error}</p> : null}
      </div>
    </div>
  );
}
