/**
 * Split page-level text into overlapping chunks that never cross a page
 * boundary, so every retrieved passage can cite an exact page number.
 */

export type PageText = { page: number; text: string };
export type Chunk = { index: number; page: number; content: string };

export function cleanText(text: string): string {
  return text
    .replace(/\u0000/g, "")
    .replace(/[\t\f\v\r]+/g, " ")
    .replace(/[ \u00a0]{2,}/g, " ")
    .replace(/-\n(?=\p{Ll})/gu, "") // re-join hyphenated English line breaks
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

function splitSentences(paragraph: string): string[] {
  // Split after Latin/Arabic sentence punctuation while keeping it.
  return paragraph.split(/(?<=[.!?؟۔])\s+/u).filter(Boolean);
}

export function chunkPages(pages: PageText[], opts: { size?: number; overlap?: number; minChars?: number } = {}): Chunk[] {
  const size = opts.size ?? 1200;
  const overlap = Math.min(opts.overlap ?? 180, Math.floor(size / 3));
  const minChars = opts.minChars ?? 40;
  const chunks: Chunk[] = [];

  for (const { page, text } of pages) {
    const clean = cleanText(text);
    if (clean.length < minChars) continue;

    const units: string[] = [];
    for (const para of clean.split(/\n{2,}|\n(?=\s*[-•▪●◦]\s)/)) {
      const p = para.replace(/\n/g, " ").trim();
      if (!p) continue;
      if (p.length <= size) units.push(p);
      else {
        for (const s of splitSentences(p)) {
          if (s.length <= size) units.push(s);
          else for (let i = 0; i < s.length; i += size - overlap) units.push(s.slice(i, i + size));
        }
      }
    }

    let current = "";
    for (const unit of units) {
      if (current && current.length + unit.length + 1 > size) {
        chunks.push({ index: chunks.length, page, content: current.trim() });
        const tail = current.slice(Math.max(0, current.length - overlap));
        const cut = tail.indexOf(" ");
        current = (cut > 0 ? tail.slice(cut + 1) : tail) + " " + unit;
      } else {
        current = current ? `${current} ${unit}` : unit;
      }
    }
    if (current.trim().length >= minChars || (current.trim() && !chunks.some((c) => c.page === page))) {
      chunks.push({ index: chunks.length, page, content: current.trim() });
    }
  }
  return chunks;
}
