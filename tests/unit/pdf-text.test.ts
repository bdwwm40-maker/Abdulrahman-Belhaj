import { describe, expect, it } from "vitest";
import { itemsToText, type PdfTextItem } from "@/lib/documents/pdf-text";

const item = (str: string, x: number, w: number, y = 100, extra: Partial<PdfTextItem> = {}): PdfTextItem => ({
  str,
  x,
  y,
  w,
  h: 10,
  ...extra,
});

describe("itemsToText", () => {
  it("joins an English line, adding spaces only at real gaps", () => {
    expect(itemsToText([item("Cardi", 0, 25), item("ology", 25, 25), item("basics", 60, 30)])).toBe("Cardiology basics");
  });

  it("starts a new line when the baseline changes or at end-of-line markers", () => {
    const text = itemsToText([
      item("Line one", 0, 40, 100),
      item("Line two", 0, 40, 80),
      item("Line", 0, 20, 60, { eol: true }),
      item("three", 0, 25, 60),
    ]);
    expect(text).toBe("Line one\nLine two\nLine\nthree");
  });

  it("reorders an Arabic line stored in visual (left-to-right) order", () => {
    // Content stream order is left to right; logical reading starts at the right edge.
    const text = itemsToText([item("بكم", 50, 40), item("مرحبا", 100, 50)]);
    expect(text).toBe("مرحبا بكم");
  });

  it("keeps an embedded English run left-to-right inside an Arabic line", () => {
    const text = itemsToText([item("Acetyl", 5, 35), item("salicylic", 45, 35), item("يعرف هذا الدواء علميا باسم حمض", 90, 150)]);
    expect(text).toBe("يعرف هذا الدواء علميا باسم حمض Acetyl salicylic");
  });

  it("folds Arabic presentation forms back to base letters", () => {
    // س (initial) ل (medial) ا (final) م (isolated)
    expect(itemsToText([item("\uFEB3\uFEE0\uFE8E\uFEE1", 0, 40)])).toBe("سلام");
  });

  it("ignores empty items and returns an empty string for an empty page", () => {
    expect(itemsToText([])).toBe("");
    expect(itemsToText([item("", 0, 0), item("   ", 0, 5)])).toBe("");
  });
});
