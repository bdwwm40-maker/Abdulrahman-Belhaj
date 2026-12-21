import "server-only";
import JSZip from "jszip";
import type { DocKind } from "./validate";
import type { PageText } from "./chunk";
import { itemsToText, type PdfTextItem } from "./pdf-text";

export type Extraction = { pages: PageText[]; pageCount: number };

const DOCX_PSEUDO_PAGE = 3200; // characters per "page" for Word files (no fixed pagination)

export async function extractPdf(bytes: Uint8Array): Promise<Extraction> {
  const { getDocumentProxy } = await import("unpdf");
  const pdf = await getDocumentProxy(new Uint8Array(bytes));
  const pages: PageText[] = [];
  try {
    for (let n = 1; n <= pdf.numPages; n++) {
      const page = await pdf.getPage(n);
      const content = await page.getTextContent();
      const items: PdfTextItem[] = [];
      for (const raw of content.items) {
        if (!("str" in raw)) continue; // marked-content markers
        items.push({ str: raw.str, x: raw.transform[4], y: raw.transform[5], w: raw.width, h: raw.height || Math.abs(raw.transform[3]), eol: raw.hasEOL });
      }
      pages.push({ page: n, text: itemsToText(items) });
      page.cleanup();
    }
    return { pageCount: pdf.numPages, pages };
  } finally {
    await pdf.cleanup().catch(() => undefined);
  }
}

export async function extractDocx(bytes: Uint8Array): Promise<Extraction> {
  const mammoth = await import("mammoth");
  const { value } = await mammoth.extractRawText({ buffer: Buffer.from(bytes) });
  const paragraphs = value.split(/\n{2,}/);
  const pages: PageText[] = [];
  let buf = "";
  for (const p of paragraphs) {
    if (buf && buf.length + p.length > DOCX_PSEUDO_PAGE) {
      pages.push({ page: pages.length + 1, text: buf });
      buf = "";
    }
    buf = buf ? `${buf}\n\n${p}` : p;
  }
  if (buf.trim()) pages.push({ page: pages.length + 1, text: buf });
  return { pages, pageCount: pages.length };
}

function decodeXml(s: string): string {
  return s
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&#(\d+);/g, (_, n: string) => String.fromCodePoint(Number(n)))
    .replace(/&#x([0-9a-f]+);/gi, (_, n: string) => String.fromCodePoint(parseInt(n, 16)))
    .replace(/&amp;/g, "&");
}

/** Slide text from <a:p> paragraphs; each slide is one page. Speaker notes are appended. */
export async function extractPptx(bytes: Uint8Array): Promise<Extraction> {
  const zip = await JSZip.loadAsync(bytes);
  const slideNames = Object.keys(zip.files)
    .filter((n) => /^ppt\/slides\/slide\d+\.xml$/.test(n))
    .sort((a, b) => Number(/(\d+)\.xml$/.exec(a)![1]) - Number(/(\d+)\.xml$/.exec(b)![1]));

  const paragraphsOf = (xml: string) =>
    (xml.match(/<a:p>[\s\S]*?<\/a:p>|<a:p [\s\S]*?<\/a:p>/g) ?? [])
      .map((p) => decodeXml((p.match(/<a:t>([\s\S]*?)<\/a:t>/g) ?? []).map((t) => t.replace(/<\/?a:t>/g, "")).join("")).trim())
      .filter(Boolean);

  const pages: PageText[] = [];
  for (let i = 0; i < slideNames.length; i++) {
    const xml = await zip.file(slideNames[i])!.async("string");
    const parts = paragraphsOf(xml);
    const num = /(\d+)\.xml$/.exec(slideNames[i])![1];
    const notes = zip.file(`ppt/notesSlides/notesSlide${num}.xml`);
    if (notes) {
      const n = paragraphsOf(await notes.async("string")).filter((x) => !/^\d+$/.test(x));
      if (n.length) parts.push("", ...n);
    }
    pages.push({ page: i + 1, text: parts.join("\n") });
  }
  return { pages, pageCount: slideNames.length };
}

export async function extractDocument(bytes: Uint8Array, kind: DocKind): Promise<Extraction> {
  if (kind === "pdf") return extractPdf(bytes);
  if (kind === "docx") return extractDocx(bytes);
  return extractPptx(bytes);
}
