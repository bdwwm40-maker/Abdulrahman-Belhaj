import { describe, expect, it, vi } from "vitest";

// Server-action helpers import server-only and Next/Supabase modules; the
// pure FormData readers tested here need none of them.
vi.mock("server-only", () => ({}));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
vi.mock("next/navigation", () => ({ unstable_rethrow: vi.fn(), redirect: vi.fn() }));
vi.mock("@/lib/flash", () => ({ redirectWith: vi.fn() }));
vi.mock("@/lib/supabase/admin", () => ({ createAdminClient: vi.fn(), hasAdminClient: () => false }));

const { ActionError, bool, dbErrorCode, hexColor, httpUrl, int, latinSlug, lines, list, oneOf, req, str, uuid } = await import("@/lib/actions");

const form = (entries: Record<string, string>) => {
  const fd = new FormData();
  for (const [k, v] of Object.entries(entries)) fd.set(k, v);
  return fd;
};

const invalid = (fn: () => unknown) => {
  try {
    fn();
  } catch (e) {
    return e instanceof ActionError ? e.code : "other";
  }
  return "no-throw";
};

describe("FormData readers", () => {
  it("trims, caps and turns empty strings into null", () => {
    const fd = form({ a: "  hello  ", b: "   ", c: "abcdef" });
    expect(str(fd, "a")).toBe("hello");
    expect(str(fd, "b")).toBeNull();
    expect(str(fd, "missing")).toBeNull();
    expect(str(fd, "c", 3)).toBe("abc");
    expect(invalid(() => req(fd, "b"))).toBe("invalid");
  });

  it("parses integers within bounds", () => {
    const fd = form({ ok: "4", low: "0", high: "31", bad: "four" });
    expect(int(fd, "ok", 1, 30)).toBe(4);
    expect(int(fd, "missing", 1, 30)).toBeNull();
    expect(invalid(() => int(fd, "low", 1, 30))).toBe("invalid");
    expect(invalid(() => int(fd, "high", 1, 30))).toBe("invalid");
    expect(invalid(() => int(fd, "bad"))).toBe("invalid");
  });

  it("validates UUIDs, booleans and enum values", () => {
    const fd = form({ id: "a2675cb9-8e25-4614-a078-39df160b8a96", bad: "1; drop table", on: "on", role: "admin", other: "root" });
    expect(uuid(fd, "id")).toBe("a2675cb9-8e25-4614-a078-39df160b8a96");
    expect(invalid(() => uuid(fd, "bad"))).toBe("invalid");
    expect(bool(fd, "on")).toBe(true);
    expect(bool(fd, "missing")).toBe(false);
    const roles = ["student", "professor", "librarian", "admin"] as const;
    expect(oneOf(fd, "role", roles)).toBe("admin");
    expect(oneOf(fd, "other", roles, "student")).toBe("student");
    expect(invalid(() => oneOf(fd, "other", roles))).toBe("invalid");
  });

  it("splits keyword lists on Latin and Arabic commas and removes duplicates", () => {
    const fd = form({ k: "قلب، رئة, Heart,heart\nKidney, ," });
    expect(list(fd, "k")).toEqual(["قلب", "رئة", "Heart", "Kidney"]);
    expect(lines(form({ a: "Author One\r\n\r\n Author Two " }), "a")).toEqual(["Author One", "Author Two"]);
  });

  it("accepts only http(s) URLs", () => {
    expect(httpUrl(form({ u: "https://pubmed.ncbi.nlm.nih.gov/123" }), "u")).toBe("https://pubmed.ncbi.nlm.nih.gov/123");
    expect(invalid(() => httpUrl(form({ u: "javascript:alert(1)" }), "u"))).toBe("invalid");
    expect(invalid(() => httpUrl(form({ u: "not a url" }), "u"))).toBe("invalid");
    expect(httpUrl(form({}), "u")).toBeNull();
  });

  it("keeps colours to #rrggbb", () => {
    expect(hexColor(form({ c: "#1A2b3C" }), "c", "#000000")).toBe("#1A2b3C");
    expect(hexColor(form({ c: "red;background:url(x)" }), "c", "#000000")).toBe("#000000");
  });
});

describe("latinSlug", () => {
  it("builds a URL slug from Latin titles", () => {
    expect(latinSlug("Introduction to Nursing: Ethics & Practice!", "article")).toBe("introduction-to-nursing-ethics-practice");
    expect(latinSlug("Café Médical", "article")).toBe("cafe-medical");
  });

  it("falls back to a unique prefixed slug for Arabic titles", () => {
    const a = latinSlug("مقدمة في التمريض", "article");
    const b = latinSlug("مقدمة في التمريض", "article");
    expect(a).toMatch(/^article-[a-z0-9]+$/);
    expect(a).not.toBe(b);
  });
});

describe("database error mapping", () => {
  it("maps Postgres codes to flash codes", () => {
    expect(dbErrorCode({ code: "42501" })).toBe("forbidden");
    expect(dbErrorCode({ code: "23505" })).toBe("slug_taken");
    expect(dbErrorCode({ code: "23514" })).toBe("invalid");
    expect(dbErrorCode({ code: "PGRST116" })).toBe("not_found");
    expect(dbErrorCode({ code: "XX000" })).toBe("failed");
    expect(dbErrorCode(null)).toBe("failed");
  });
});
