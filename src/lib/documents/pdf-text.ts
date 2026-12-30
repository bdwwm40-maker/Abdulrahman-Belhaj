/**
 * Rebuilds readable text from pdf.js text items.
 *
 * Many Arabic PDFs (browser "print to PDF", some publishers) store glyphs in
 * visual order as Arabic presentation forms. A plain join of the text items
 * then yields reversed, unsearchable Arabic. Here items are grouped into lines
 * in content-stream order (which keeps multi-column layouts intact), each RTL
 * line is re-ordered right-to-left by x position (keeping embedded LTR runs
 * such as numbers and English terms left-to-right), and NFKC normalization
 * folds presentation forms and ligatures back to base letters.
 * Pure function – unit tested.
 */

export type PdfTextItem = { str: string; x: number; y: number; w: number; h: number; eol?: boolean };

const RTL_CHAR = /[\u0590-\u08FF\uFB1D-\uFDFF\uFE70-\uFEFF]/;
const RTL_GLOBAL = /[\u0590-\u08FF\uFB1D-\uFDFF\uFE70-\uFEFF]/g;
const LTR_GLOBAL = /[A-Za-z\u00C0-\u024F\u0370-\u03FF\u0400-\u04FF]/g;
const LTR_STRONG = /[A-Za-z0-9\u00C0-\u024F\u0370-\u03FF\u0400-\u04FF]/;

function count(re: RegExp, s: string) {
  return s.match(re)?.length ?? 0;
}

function isLtrItem(it: PdfTextItem) {
  return LTR_STRONG.test(it.str) && !RTL_CHAR.test(it.str);
}

function isNeutral(it: PdfTextItem) {
  return !LTR_STRONG.test(it.str) && !RTL_CHAR.test(it.str);
}

/** Order items of one RTL line for logical reading. */
function orderRtl(items: PdfTextItem[]): PdfTextItem[] {
  const sorted = [...items].sort((a, b) => b.x + b.w - (a.x + a.w));
  const out: PdfTextItem[] = [];
  let i = 0;
  while (i < sorted.length) {
    if (!isLtrItem(sorted[i])) {
      out.push(sorted[i++]);
      continue;
    }
    // Collect an LTR run (LTR items plus neutrals that sit between LTR items).
    let j = i + 1;
    let lastLtr = i;
    while (j < sorted.length && (isLtrItem(sorted[j]) || isNeutral(sorted[j]))) {
      if (isLtrItem(sorted[j])) lastLtr = j;
      j++;
    }
    out.push(...sorted.slice(i, lastLtr + 1).reverse());
    i = lastLtr + 1;
  }
  return out;
}

function joinLine(items: PdfTextItem[]): string {
  let s = "";
  for (let k = 0; k < items.length; k++) {
    const it = items[k];
    if (k > 0 && s && !/\s$/.test(s) && !/^\s/.test(it.str)) {
      const prev = items[k - 1];
      // Horizontal distance between the two boxes, whichever side the next one
      // is on: an RTL line can contain LTR runs (English terms, numbers).
      const gap = Math.max(prev.x - (it.x + it.w), it.x - (prev.x + prev.w));
      const size = Math.max(it.h, prev.h, 1);
      if (gap > size * 0.25) s += " ";
    }
    s += it.str;
  }
  return s;
}

export function itemsToText(items: PdfTextItem[]): string {
  const lines: PdfTextItem[][] = [];
  let cur: PdfTextItem[] = [];
  let curY: number | null = null;
  const flush = () => {
    if (cur.length) lines.push(cur);
    cur = [];
    curY = null;
  };

  for (const it of items) {
    if (it.str) {
      const tol = Math.max(2, (it.h || 10) * 0.5);
      if (curY !== null && Math.abs(it.y - curY) > tol) flush();
      cur.push(it);
      if (curY === null && it.str.trim()) curY = it.y;
    }
    if (it.eol) flush();
  }
  flush();

  return lines
    .map((line) => {
      const text = line.map((i) => i.str).join("");
      const rtl = count(RTL_GLOBAL, text) > count(LTR_GLOBAL, text);
      return joinLine(rtl ? orderRtl(line) : line).normalize("NFKC").replace(/[ \u00a0]{2,}/g, " ").trim();
    })
    .filter(Boolean)
    .join("\n");
}
