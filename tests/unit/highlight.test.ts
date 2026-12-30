import { describe, expect, it } from "vitest";
import { buildSnippet, findMatches, normalizeArabic, queryTerms, stemTerm, toSegments } from "@/lib/search/highlight";

describe("normalizeArabic", () => {
  it("folds hamza/alef variants, taa marbuta and alef maqsura", () => {
    expect(normalizeArabic("أحمد إسلام آمنة مدرسة مستشفى")).toBe("احمد اسلام امنه مدرسه مستشفي");
  });

  it("removes diacritics (tashkeel) and tatweel", () => {
    expect(normalizeArabic("مُسْتَشْفَى")).toBe("مستشفي");
    expect(normalizeArabic("طـــب")).toBe("طب");
  });

  it("converts Arabic-Indic digits and lowercases Latin text", () => {
    expect(normalizeArabic("١٢٣ ۴۵ ECG")).toBe("123 45 ecg");
  });

  it("folds presentation forms from PDF text layers", () => {
    expect(normalizeArabic("\uFEB3\uFEE0\uFE8E\uFEE1")).toBe("سلام");
  });
});

describe("query terms", () => {
  it("drops stop words and light-stems Arabic terms", () => {
    expect(queryTerms("ما هي أمراض القلب")).toEqual(["امراض", "قلب"]);
  });

  it("stems common Arabic prefixes/suffixes and English plurals", () => {
    expect(stemTerm("والممرضات")).toBe("ممرض");
    // A light stem: enough to find "مستشفى" and "مستشفيات" in the text.
    expect(stemTerm("بالمستشفى")).toBe("مستشف");
    expect(stemTerm("infections")).toBe("infection");
    expect(stemTerm("cells")).toBe("cells");
  });
});

describe("highlighting", () => {
  it("highlights the whole word that contains the stem", () => {
    const text = "أمراض القلب والأوعية";
    expect(findMatches(text, ["قلب"])).toEqual([[6, 11]]);
  });

  it("maps matches back to the original text when it has diacritics", () => {
    const text = "القَلْب";
    expect(findMatches(text, ["قلب"])).toEqual([[0, text.length]]);
  });

  it("merges overlapping ranges into segments", () => {
    const segs = toSegments("blood pressure", findMatches("blood pressure", ["blood", "press"]));
    expect(segs).toEqual([
      { text: "blood", hit: true },
      { text: " ", hit: false },
      { text: "pressure", hit: true },
    ]);
  });

  it("builds a snippet around the first match with ellipses", () => {
    const filler = "Lorem ipsum dolor sit amet. ".repeat(30);
    const segs = buildSnippet(`${filler} Hypertension is high blood pressure. ${filler}`, "hypertension", 120);
    expect(segs[0]).toEqual({ text: "… ", hit: false });
    expect(segs.at(-1)).toEqual({ text: " …", hit: false });
    expect(segs.some((s) => s.hit && s.text === "Hypertension")).toBe(true);
    expect(segs.map((s) => s.text).join("").length).toBeLessThanOrEqual(130);
  });

  it("returns the text unhighlighted when nothing matches", () => {
    expect(buildSnippet("Renal physiology", "anatomy")).toEqual([{ text: "Renal physiology", hit: false }]);
  });
});
