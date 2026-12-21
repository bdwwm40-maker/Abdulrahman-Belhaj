import { describe, expect, it } from "vitest";
import { chunkPages, cleanText } from "@/lib/documents/chunk";

describe("cleanText", () => {
  it("removes NUL bytes, tabs and repeated spaces", () => {
    expect(cleanText("a\u0000b\t\tc    d\r\ne")).toBe("ab c d \ne");
  });

  it("re-joins English words hyphenated across a line break", () => {
    expect(cleanText("chronic inflam-\nmation")).toBe("chronic inflammation");
    // Not before a capital or a digit (e.g. "COVID-\n19" stays as written).
    expect(cleanText("COVID-\n19")).toBe("COVID-\n19");
  });

  it("collapses runs of blank lines", () => {
    expect(cleanText("a\n\n\n\n\nb")).toBe("a\n\nb");
  });
});

describe("chunkPages", () => {
  const sentence = (i: number) => `Sentence number ${i} describes the cardiac cycle in some detail.`;
  const longPage = Array.from({ length: 80 }, (_, i) => sentence(i)).join(" ");

  it("skips pages that have almost no text", () => {
    expect(chunkPages([{ page: 1, text: "  12 " }])).toEqual([]);
  });

  it("keeps a short page as a single chunk with its page number", () => {
    const chunks = chunkPages([{ page: 7, text: "تتكون الدورة القلبية من مرحلتي الانقباض والانبساط في عضلة القلب." }]);
    expect(chunks).toHaveLength(1);
    expect(chunks[0]).toMatchObject({ index: 0, page: 7 });
  });

  it("splits long pages into bounded, overlapping chunks", () => {
    const size = 400;
    const overlap = 80;
    const chunks = chunkPages([{ page: 3, text: longPage }], { size, overlap });
    expect(chunks.length).toBeGreaterThan(3);
    for (const c of chunks) {
      expect(c.page).toBe(3);
      expect(c.content.length).toBeLessThanOrEqual(size + overlap + 1);
    }
    // The start of each chunk repeats the tail of the previous one.
    for (let i = 1; i < chunks.length; i++) {
      const head = chunks[i].content.split(" ").slice(0, 3).join(" ");
      expect(chunks[i - 1].content).toContain(head);
    }
  });

  it("never lets a chunk cross a page boundary and numbers chunks in order", () => {
    const chunks = chunkPages(
      [
        { page: 1, text: longPage },
        { page: 2, text: longPage },
      ],
      { size: 500 },
    );
    expect(chunks.map((c) => c.index)).toEqual(chunks.map((_, i) => i));
    const pages = chunks.map((c) => c.page);
    expect(pages).toEqual([...pages].sort());
    expect(new Set(pages)).toEqual(new Set([1, 2]));
  });

  it("hard-splits a single sentence that is longer than the chunk size", () => {
    const chunks = chunkPages([{ page: 1, text: "x".repeat(2500) }], { size: 1000, overlap: 100 });
    expect(chunks.length).toBeGreaterThanOrEqual(3);
    // At most one overlap tail plus a joining space on top of the chunk size.
    for (const c of chunks) expect(c.content.length).toBeLessThanOrEqual(1000 + 100 + 1);
  });
});
