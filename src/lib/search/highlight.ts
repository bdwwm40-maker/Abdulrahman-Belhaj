/**
 * Diacritic- and letter-variant-insensitive snippet highlighting for Arabic
 * and English text. Mirrors the database's `normalize_ar` so that what the
 * search matched can be shown to the user. Pure functions (unit tested).
 */

const TASHKEEL = /[\u0610-\u061A\u064B-\u065F\u0670\u06D6-\u06ED]/;
const AR_STOP = new Set([
  "في", "من", "على", "الى", "إلى", "عن", "مع", "ما", "ماذا", "هي", "هو", "هل", "او", "أو", "ثم", "التي", "الذي", "الذين",
  "هذا", "هذه", "ذلك", "تلك", "كان", "كانت", "بين", "كل", "لا", "لم", "لن", "قد", "اي", "أي", "كيف", "لماذا", "متى", "اين",
  "the", "a", "an", "of", "and", "or", "to", "in", "on", "for", "is", "are", "what", "how", "why", "with", "by", "be",
]);

function normChar(ch: string): string {
  if (TASHKEEL.test(ch) || ch === "\u0640") return "";
  const c0 = ch.charCodeAt(0);
  // Arabic presentation forms (common in PDF text layers) fold to base letters.
  if ((c0 >= 0xfb50 && c0 <= 0xfdff) || (c0 >= 0xfe70 && c0 <= 0xfeff)) {
    const base = ch.normalize("NFKC");
    if (base !== ch) return [...base].map(normChar).join("");
  }
  switch (ch) {
    case "أ": case "إ": case "آ": case "ٱ": return "ا";
    case "ى": return "ي";
    case "ة": return "ه";
    case "ؤ": return "و";
    case "ئ": return "ي";
  }
  const code = ch.charCodeAt(0);
  if (code >= 0x0660 && code <= 0x0669) return String(code - 0x0660);
  if (code >= 0x06f0 && code <= 0x06f9) return String(code - 0x06f0);
  return ch.toLowerCase();
}

export function normalizeArabic(text: string): string {
  let out = "";
  for (const ch of text) out += normChar(ch);
  return out;
}

/** Normalized text plus a map from each normalized char back to its source index. */
function normalizeWithMap(text: string): { norm: string; map: number[] } {
  let norm = "";
  const map: number[] = [];
  let i = 0;
  for (const ch of text) {
    const n = normChar(ch);
    for (let k = 0; k < n.length; k++) {
      norm += n[k];
      map.push(i);
    }
    i += ch.length;
  }
  return { norm, map };
}

const AR_PREFIXES = ["وال", "بال", "كال", "فال", "لل", "ال"];
const AR_SUFFIXES = ["ات", "ون", "ين", "ان", "يه", "ية", "ه", "ي"];

/** Light stem used only to find the matching span in the text. */
export function stemTerm(term: string): string {
  let w = normalizeArabic(term);
  if (/^[a-z0-9]+$/.test(w)) {
    return w.length > 5 ? w.replace(/(ies|es|s|ing|ed)$/, "") : w;
  }
  for (const p of AR_PREFIXES) {
    if (w.startsWith(p) && w.length - p.length >= 3) {
      w = w.slice(p.length);
      break;
    }
  }
  for (const s of AR_SUFFIXES) {
    if (w.endsWith(s) && w.length - s.length >= 3) {
      w = w.slice(0, -s.length);
      break;
    }
  }
  return w;
}

export function queryTerms(query: string): string[] {
  const raw = normalizeArabic(query)
    .split(/[^\p{L}\p{N}]+/u)
    .filter((w) => w.length >= 2 && !AR_STOP.has(w));
  const stems = raw.map(stemTerm).filter((w) => w.length >= 2);
  return [...new Set(stems)].sort((a, b) => b.length - a.length);
}

export type Segment = { text: string; hit: boolean };

/** Find [start, end) ranges in `text` (original indices) matching any term. */
export function findMatches(text: string, terms: string[]): [number, number][] {
  if (!terms.length || !text) return [];
  const { norm, map } = normalizeWithMap(text);
  const ranges: [number, number][] = [];
  for (const term of terms) {
    let from = 0;
    while (from < norm.length) {
      const at = norm.indexOf(term, from);
      if (at === -1) break;
      // extend to the end of the word so the whole matched word is highlighted
      let end = at + term.length;
      while (end < norm.length && /[\p{L}\p{N}]/u.test(norm[end])) end++;
      let start = at;
      while (start > 0 && /[\p{L}\p{N}]/u.test(norm[start - 1])) start--;
      const s = map[start];
      const e = end < map.length ? map[end] : text.length;
      ranges.push([s, e]);
      from = end;
    }
  }
  ranges.sort((a, b) => a[0] - b[0]);
  const merged: [number, number][] = [];
  for (const r of ranges) {
    const last = merged[merged.length - 1];
    if (last && r[0] <= last[1]) last[1] = Math.max(last[1], r[1]);
    else merged.push([r[0], r[1]]);
  }
  return merged;
}

export function toSegments(text: string, ranges: [number, number][]): Segment[] {
  const out: Segment[] = [];
  let pos = 0;
  for (const [s, e] of ranges) {
    if (s > pos) out.push({ text: text.slice(pos, s), hit: false });
    out.push({ text: text.slice(s, e), hit: true });
    pos = e;
  }
  if (pos < text.length) out.push({ text: text.slice(pos), hit: false });
  return out;
}

/** A window of `maxLen` chars around the first match, split into segments. */
export function buildSnippet(content: string, query: string, maxLen = 280): Segment[] {
  const text = content.replace(/\s+/g, " ").trim();
  const terms = queryTerms(query);
  const all = findMatches(text, terms);
  if (text.length <= maxLen) return toSegments(text, all);

  const first = all[0]?.[0] ?? 0;
  let start = Math.max(0, first - Math.floor(maxLen / 3));
  if (start > 0) {
    const sp = text.indexOf(" ", start);
    if (sp !== -1 && sp - start < 20) start = sp + 1;
  }
  let end = Math.min(text.length, start + maxLen);
  if (end < text.length) {
    const sp = text.lastIndexOf(" ", end);
    if (sp > start + maxLen / 2) end = sp;
  }
  const slice = text.slice(start, end);
  const ranges = findMatches(slice, terms);
  const segs = toSegments(slice, ranges);
  if (start > 0) segs.unshift({ text: "… ", hit: false });
  if (end < text.length) segs.push({ text: " …", hit: false });
  return segs;
}
