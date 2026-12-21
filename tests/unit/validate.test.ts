import { describe, expect, it } from "vitest";
import {
  extensionOf,
  kindFromName,
  sanitizeFileName,
  sniffDocument,
  sniffImage,
  validateDocument,
} from "@/lib/documents/validate";

const enc = new TextEncoder();
const bytes = (...parts: (number[] | string)[]) =>
  new Uint8Array(parts.flatMap((p) => (typeof p === "string" ? [...enc.encode(p)] : p)));

const PDF = bytes("%PDF-1.7\n%\xe2\xe3\n1 0 obj\n<<>>\nendobj\n");
const ZIP = [0x50, 0x4b, 0x03, 0x04];
const DOCX = bytes(ZIP, "....[Content_Types].xml....word/document.xml....");
const PPTX = bytes(ZIP, "....[Content_Types].xml....ppt/presentation.xml....");

describe("file names", () => {
  it("reads the extension case-insensitively", () => {
    expect(extensionOf("Lecture-01.PDF")).toBe("pdf");
    expect(extensionOf("archive.tar.gz")).toBe("gz");
    expect(extensionOf("no-extension")).toBe("");
  });

  it("only accepts PDF, Word and PowerPoint by name", () => {
    expect(kindFromName("notes.docx")).toBe("docx");
    expect(kindFromName("slides.pptx")).toBe("pptx");
    expect(kindFromName("virus.exe")).toBeNull();
    expect(kindFromName("old.doc")).toBeNull();
  });

  it("strips paths and control characters but keeps Arabic", () => {
    expect(sanitizeFileName("../../etc/passwd")).toBe("passwd");
    expect(sanitizeFileName("C:\\Users\\x\\محاضرة   1.pdf")).toBe("محاضرة 1.pdf");
    expect(sanitizeFileName('bad<>:"|?*\u0007name.pdf')).toBe("badname.pdf");
    expect(sanitizeFileName("///")).toBe("file");
    expect(sanitizeFileName("a".repeat(400) + ".pdf")).toHaveLength(180);
  });
});

describe("magic-number sniffing", () => {
  it("detects PDF, including a leading BOM or whitespace", () => {
    expect(sniffDocument(PDF)).toBe("pdf");
    expect(sniffDocument(bytes([0xef, 0xbb, 0xbf, 0x0a], "%PDF-1.4"))).toBe("pdf");
  });

  it("tells Word from PowerPoint inside the zip container", () => {
    expect(sniffDocument(DOCX)).toBe("docx");
    expect(sniffDocument(PPTX)).toBe("pptx");
  });

  it("rejects anything else", () => {
    expect(sniffDocument(bytes("<html><script>alert(1)</script>"))).toBeNull();
    expect(sniffDocument(bytes(ZIP, "just a zip with other files"))).toBeNull();
    expect(sniffDocument(new Uint8Array())).toBeNull();
  });

  it("recognizes PNG, JPEG and WebP images only", () => {
    expect(sniffImage(bytes([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a]))).toBe("image/png");
    expect(sniffImage(bytes([0xff, 0xd8, 0xff, 0xe0]))).toBe("image/jpeg");
    expect(sniffImage(bytes("RIFF", [0, 0, 0, 0], "WEBPVP8 "))).toBe("image/webp");
    expect(sniffImage(bytes("<svg onload=alert(1)>"))).toBeNull();
    expect(sniffImage(bytes("GIF89a"))).toBeNull();
  });
});

describe("validateDocument", () => {
  const MB = 1024 * 1024;

  it("accepts a real file whose name matches its bytes", () => {
    expect(validateDocument(PDF, "book.pdf", MB)).toEqual({ ok: true, kind: "pdf", mime: "application/pdf" });
    expect(validateDocument(DOCX, "notes.docx", MB)).toMatchObject({ ok: true, kind: "docx" });
  });

  it("rejects empty, oversized, unknown and disguised files", () => {
    expect(validateDocument(new Uint8Array(), "a.pdf", MB)).toEqual({ ok: false, reason: "empty" });
    expect(validateDocument(PDF, "a.pdf", 10)).toEqual({ ok: false, reason: "size" });
    expect(validateDocument(PDF, "a.exe", MB)).toEqual({ ok: false, reason: "type" });
    expect(validateDocument(bytes("MZ\x90\x00"), "a.pdf", MB)).toEqual({ ok: false, reason: "type" });
    // A PDF renamed to .docx (or vice versa) is refused.
    expect(validateDocument(PDF, "a.docx", MB)).toEqual({ ok: false, reason: "mismatch" });
    expect(validateDocument(PPTX, "a.docx", MB)).toEqual({ ok: false, reason: "mismatch" });
  });
});
