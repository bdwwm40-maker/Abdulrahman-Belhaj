/**
 * Centralised, typed access to configuration. Secret values never leave the
 * server: `integrationStatus()` only reports whether something is configured.
 */

function read(name: string): string | undefined {
  const v = process.env[name];
  return v && v.trim() !== "" ? v.trim() : undefined;
}

export const publicEnv = {
  siteUrl: read("NEXT_PUBLIC_SITE_URL") ?? "http://localhost:3000",
  supabaseUrl: read("NEXT_PUBLIC_SUPABASE_URL"),
  supabaseAnonKey: read("NEXT_PUBLIC_SUPABASE_ANON_KEY") ?? read("NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY"),
};

export function isSupabaseConfigured(): boolean {
  return Boolean(publicEnv.supabaseUrl && publicEnv.supabaseAnonKey);
}

export function serviceRoleKey(): string | undefined {
  return read("SUPABASE_SERVICE_ROLE_KEY") ?? read("SUPABASE_SECRET_KEY");
}

export type LlmProvider = "anthropic" | "openai-compatible" | "none";
export type EmbeddingProvider = "voyage" | "openai" | "none";

export const DEFAULT_ANTHROPIC_MODEL = "claude-opus-5-5";

export function llmConfig() {
  const provider = (read("LLM_PROVIDER") ?? "anthropic") as LlmProvider;
  const effort = read("LLM_EFFORT") ?? "medium";
  if (provider === "anthropic") {
    const apiKey = read("ANTHROPIC_API_KEY") ?? read("ANTHROPIC_AUTH_TOKEN");
    return {
      provider,
      model: read("LLM_MODEL") ?? DEFAULT_ANTHROPIC_MODEL,
      effort,
      configured: Boolean(apiKey),
      baseUrl: undefined as string | undefined,
      apiKey,
    };
  }
  if (provider === "openai-compatible") {
    const baseUrl = read("OPENAI_COMPATIBLE_BASE_URL");
    const apiKey = read("OPENAI_COMPATIBLE_API_KEY");
    const model = read("LLM_MODEL");
    return {
      provider,
      model: model ?? "",
      effort,
      configured: Boolean(baseUrl && model),
      baseUrl,
      apiKey,
    };
  }
  return { provider: "none" as const, model: "", effort, configured: false, baseUrl: undefined, apiKey: undefined };
}

export function embeddingConfig() {
  const provider = (read("EMBEDDING_PROVIDER") ?? "none") as EmbeddingProvider;
  const dimensions = Number(read("EMBEDDING_DIMENSIONS") ?? 1024);
  if (provider === "voyage") {
    const apiKey = read("VOYAGE_API_KEY");
    return { provider, model: read("EMBEDDING_MODEL") ?? "voyage-3.5", dimensions, apiKey, configured: Boolean(apiKey) };
  }
  if (provider === "openai") {
    const apiKey = read("OPENAI_API_KEY");
    return {
      provider,
      model: read("EMBEDDING_MODEL") ?? "text-embedding-3-small",
      dimensions,
      apiKey,
      baseUrl: read("OPENAI_EMBEDDINGS_BASE_URL") ?? "https://api.openai.com/v1",
      configured: Boolean(apiKey),
    };
  }
  return { provider: "none" as const, model: "", dimensions, apiKey: undefined, configured: false };
}

export function allowedEmailDomains(): string[] {
  return (read("ALLOWED_EMAIL_DOMAINS") ?? "")
    .split(",")
    .map((d) => d.trim().toLowerCase())
    .filter(Boolean);
}

export function maxUploadBytes(): number {
  const mb = Number(read("MAX_UPLOAD_MB") ?? 100);
  return Math.max(1, Math.min(mb, 500)) * 1024 * 1024;
}

/** Safe-to-display integration status (no secrets). */
export function integrationStatus() {
  const llm = llmConfig();
  const emb = embeddingConfig();
  return {
    supabase: {
      url: Boolean(publicEnv.supabaseUrl),
      anonKey: Boolean(publicEnv.supabaseAnonKey),
      serviceRole: Boolean(serviceRoleKey()),
    },
    llm: { provider: llm.provider, model: llm.model, configured: llm.configured, effort: llm.effort },
    embeddings: { provider: emb.provider, model: emb.model, dimensions: emb.dimensions, configured: emb.configured },
    registrationDomains: allowedEmailDomains(),
  };
}
