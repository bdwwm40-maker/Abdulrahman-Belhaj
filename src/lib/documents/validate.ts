/**
 * Upload validation. File type is decided by the file's own bytes (magic
 * numbers), never by the client-supplied name or MIME type alone.
 */

export type DocKind = "pdf" | "docx" | "pptx";

export const DOC_TYPES: Record<DocKind, { mime: string; label: string }> = {
  pdf: { mime: "application/pdf", label: "PDF" },
  docx: { mime: "application/vnd.openxmlformats-officedocument.wordprocessingml.document", label: "Word" },
  pptx: { mime: "application/vnd.openxmlformats-officedocument.presentationml.presentation", label: "PowerPoint" },
};

export const ACCEPT_ATTR = ".pdf,.docx,.pptx,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document,application/vnd.openxmlformats-officedocument.presentationml.presentation";

export const IMAGE_TYPES: Record<string, string> = {
  png: "image/png",
  jpg: "image/jpeg",
  jpeg: "image/jpeg",
  webp: "image/webp",
};

export function extensionOf(fileName: string): string {
  const m = /\.([a-z0-9]{1,8})$/i.exec(fileName.trim());
  return m ? m[1].toLowerCase() : "";
}

export function kindFromName(fileName: string): DocKind | null {
  const ext = extensionOf(fileName);
  return ext === "pdf" || ext === "docx" || ext === "pptx" ? ext : null;
}

/** Strip path components and control characters; keep Arabic letters. */
export function sanitizeFileName(name: string): string {
  const base = name.split(/[\\/]/).pop() ?? "file";
  const cleaned = base.replace(/[\u0000-\u001f\u007f<>:"|?*]+/g, "").replace(/\s+/g, " ").trim();
  return (cleaned || "file").slice(0, 180);
}

function startsWith(bytes: Uint8Array, sig: number[]): boolean {
  if (bytes.length < sig.length) return false;
  return sig.every((b, i) => bytes[i] === b);
}

const PDF_SIG = [0x25, 0x50, 0x44, 0x46, 0x2d]; // %PDF-
const ZIP_SIG = [0x50, 0x4b, 0x03, 0x04]; // PK\x03\x04

/**
 * Detect the real document type from its bytes. For OOXML (zip) files we
 * look for the package part names that distinguish Word from PowerPoint.
 */
export function sniffDocument(bytes: Uint8Array): DocKind | null {
  // Some PDFs have leading whitespace/BOM before the header (allowed within the first 1 KB).
  const head = bytes.subarray(0, 1024);
  for (let i = 0; i < Math.min(head.length - 5, 1019); i++) {
    if (head[i] === 0x25 && startsWith(head.subarray(i), PDF_SIG)) return "pdf";
  }
  if (startsWith(bytes, ZIP_SIG)) {
    const probe = new TextDecoder("latin1").decode(bytes.subarray(0, Math.min(bytes.length, 64 * 1024)));
    const all = probe.includes("[Content_Types].xml") || bytes.length > 64 * 1024;
    if (probe.includes("word/")) return "docx";
    if (probe.includes("ppt/")) return "pptx";
    if (all) {
      // Central directory is at the end of the archive.
      const tail = new TextDecoder("latin1").decode(bytes.subarray(Math.max(0, bytes.length - 256 * 1024)));
      if (tail.includes("word/document.xml")) return "docx";
      if (tail.includes("ppt/presentation.xml")) return "pptx";
    }
  }
  return null;
}

export function sniffImage(bytes: Uint8Array): string | null {
  if (startsWith(bytes, [0x89, 0x50, 0x4e, 0x47])) return "image/png";
  if (startsWith(bytes, [0xff, 0xd8, 0xff])) return "image/jpeg";
  if (startsWith(bytes, [0x52, 0x49, 0x46, 0x46]) && bytes.length > 12 && String.fromCharCode(...bytes.subarray(8, 12)) === "WEBP") return "image/webp";
  return null;
}

export type ValidationResult = { ok: true; kind: DocKind; mime: string } | { ok: false; reason: "type" | "size" | "empty" | "mismatch" };

export function validateDocument(bytes: Uint8Array, fileName: string, maxBytes: number): ValidationResult {
  if (bytes.length === 0) return { ok: false, reason: "empty" };
  if (bytes.length > maxBytes) return { ok: false, reason: "size" };
  const claimed = kindFromName(fileName);
  if (!claimed) return { ok: false, reason: "type" };
  const actual = sniffDocument(bytes);
  if (!actual) return { ok: false, reason: "type" };
  if (actual !== claimed) return { ok: false, reason: "mismatch" };
  return { ok: true, kind: actual, mime: DOC_TYPES[actual].mime };
}
