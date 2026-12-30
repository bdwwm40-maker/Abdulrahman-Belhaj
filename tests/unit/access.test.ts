import { afterEach, describe, expect, it, vi } from "vitest";
import { canUpload, ownsPath, purposeForBucket, UPLOAD_RULES } from "@/lib/documents/storage";
import { DEFAULT_ANTHROPIC_MODEL, embeddingConfig, llmConfig } from "@/lib/env";
import { formatBytes, formatNumber, intParam, param, readingMinutes, safeNext, storagePublicUrl } from "@/lib/utils";

describe("upload rules", () => {
  it("lets only staff upload library files, course files and covers", () => {
    for (const purpose of ["library", "materials", "cover"] as const) {
      expect(canUpload("student", purpose)).toBe(false);
      expect(canUpload("professor", purpose)).toBe(true);
      expect(canUpload("librarian", purpose)).toBe(true);
      expect(canUpload("admin", purpose)).toBe(true);
    }
  });

  it("lets every signed-in user attach chat files and article images", () => {
    expect(canUpload("student", "chat")).toBe(true);
    expect(canUpload("student", "article")).toBe(true);
  });

  it("caps chat uploads at 20 MB and images at 5 MB", () => {
    const MB = 1024 * 1024;
    expect(UPLOAD_RULES.chat.maxBytes(50 * MB)).toBe(20 * MB);
    expect(UPLOAD_RULES.library.maxBytes(50 * MB)).toBe(50 * MB);
    expect(UPLOAD_RULES.cover.maxBytes(50 * MB)).toBe(5 * MB);
  });

  it("maps buckets back to purposes", () => {
    expect(purposeForBucket("chat-uploads")).toBe("chat");
    expect(purposeForBucket("library")).toBe("library");
    expect(purposeForBucket("unknown")).toBeNull();
  });

  it("only accepts object paths inside the uploader's own folder", () => {
    const uid = "0f8b1c1e-3f7a-4d7e-9a43-6b1d2c3e4f50";
    expect(ownsPath(uid, `${uid}/2026/file.pdf`)).toBe(true);
    expect(ownsPath(uid, `other-user/${uid}/file.pdf`)).toBe(false);
    expect(ownsPath(uid, `${uid}/../other/file.pdf`)).toBe(false);
    expect(ownsPath(uid, `${uid}//file.pdf`)).toBe(false);
    expect(ownsPath(uid, `${uid}file.pdf`)).toBe(false);
  });
});

describe("configuration", () => {
  afterEach(() => vi.unstubAllEnvs());

  it("defaults to Claude Opus 5.5 and reports 'not configured' without a key", () => {
    vi.stubEnv("LLM_PROVIDER", "");
    vi.stubEnv("LLM_MODEL", "");
    vi.stubEnv("ANTHROPIC_API_KEY", "");
    vi.stubEnv("ANTHROPIC_AUTH_TOKEN", "");
    const cfg = llmConfig();
    expect(cfg).toMatchObject({ provider: "anthropic", model: DEFAULT_ANTHROPIC_MODEL, configured: false, effort: "medium" });
    expect(DEFAULT_ANTHROPIC_MODEL).toBe("claude-opus-5-5");
  });

  it("is configured once a key is present and honours LLM_MODEL / LLM_EFFORT", () => {
    vi.stubEnv("LLM_PROVIDER", "anthropic");
    vi.stubEnv("ANTHROPIC_API_KEY", "test-key");
    vi.stubEnv("LLM_MODEL", "claude-sonnet-5-5");
    vi.stubEnv("LLM_EFFORT", "high");
    expect(llmConfig()).toMatchObject({ configured: true, model: "claude-sonnet-5-5", effort: "high" });
  });

  it("needs a base URL and a model for an OpenAI-compatible provider", () => {
    vi.stubEnv("LLM_PROVIDER", "openai-compatible");
    vi.stubEnv("LLM_MODEL", "");
    vi.stubEnv("OPENAI_COMPATIBLE_BASE_URL", "http://127.0.0.1:4010/v1");
    expect(llmConfig().configured).toBe(false);
    vi.stubEnv("LLM_MODEL", "local-model");
    expect(llmConfig()).toMatchObject({ configured: true, model: "local-model" });
  });

  it("can turn the assistant off entirely", () => {
    vi.stubEnv("LLM_PROVIDER", "none");
    expect(llmConfig()).toMatchObject({ provider: "none", configured: false });
  });

  it("keeps embeddings off by default with 1024 dimensions", () => {
    vi.stubEnv("EMBEDDING_PROVIDER", "");
    vi.stubEnv("EMBEDDING_DIMENSIONS", "");
    expect(embeddingConfig()).toMatchObject({ provider: "none", configured: false, dimensions: 1024 });
  });
});

describe("utilities", () => {
  it("only allows same-site relative redirect targets", () => {
    expect(safeNext("/library?q=heart")).toBe("/library?q=heart");
    expect(safeNext("//evil.example")).toBe("/dashboard");
    expect(safeNext("/\\evil.example")).toBe("/dashboard");
    expect(safeNext("https://evil.example")).toBe("/dashboard");
    expect(safeNext(null, "/")).toBe("/");
  });

  it("formats numbers with Latin digits in both languages", () => {
    expect(formatNumber(7465, "ar")).toBe("7,465");
    expect(formatNumber(7465, "en")).toBe("7,465");
  });

  it("formats sizes and reading time", () => {
    expect(formatBytes(0)).toBeTruthy();
    expect(formatBytes(1536)).toMatch(/1\.5\s?KB/);
    expect(formatBytes(5 * 1024 * 1024)).toMatch(/5(\.0)?\s?MB/);
    expect(readingMinutes("word ".repeat(10))).toBe(1);
    expect(readingMinutes("word ".repeat(900))).toBe(5);
  });

  it("reads single search params", () => {
    expect(param({ q: ["heart", "lung"] }, "q")).toBe("heart");
    expect(param({ q: "   " }, "q")).toBeUndefined();
    expect(intParam({ page: "3" }, "page")).toBe(3);
    expect(intParam({ page: "x" }, "page")).toBeUndefined();
  });

  it("builds encoded public storage URLs", () => {
    vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", "https://project.supabase.co");
    expect(storagePublicUrl("covers", "u1/غلاف 1.png")).toBe(
      "https://project.supabase.co/storage/v1/object/public/covers/u1/%D8%BA%D9%84%D8%A7%D9%81%201.png",
    );
    expect(storagePublicUrl("covers", "https://cdn.example/x.png")).toBe("https://cdn.example/x.png");
    expect(storagePublicUrl("covers", null)).toBeNull();
    vi.unstubAllEnvs();
  });
});
