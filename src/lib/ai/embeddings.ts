import "server-only";
import { embeddingConfig } from "@/lib/env";

/**
 * Text embeddings for semantic retrieval (pgvector, 1024 dimensions).
 * Returns null when no embedding provider is configured — retrieval then
 * falls back to the Arabic/English keyword index, which always works.
 */
export async function embedTexts(texts: string[], inputType: "document" | "query"): Promise<number[][] | null> {
  const cfg = embeddingConfig();
  if (!cfg.configured || texts.length === 0) return null;
  const input = texts.map((t) => t.slice(0, 8000));

  if (cfg.provider === "voyage") {
    const res = await fetch("https://api.voyageai.com/v1/embeddings", {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${cfg.apiKey}` },
      body: JSON.stringify({ input, model: cfg.model, input_type: inputType, output_dimension: cfg.dimensions }),
      signal: AbortSignal.timeout(60_000),
    });
    if (!res.ok) throw new Error(`Voyage embeddings failed: ${res.status} ${(await res.text()).slice(0, 200)}`);
    const json = (await res.json()) as { data: { embedding: number[]; index: number }[] };
    return json.data.sort((a, b) => a.index - b.index).map((d) => d.embedding);
  }

  if (cfg.provider === "openai") {
    const res = await fetch(`${cfg.baseUrl}/embeddings`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${cfg.apiKey}` },
      body: JSON.stringify({ input, model: cfg.model, dimensions: cfg.dimensions }),
      signal: AbortSignal.timeout(60_000),
    });
    if (!res.ok) throw new Error(`OpenAI embeddings failed: ${res.status} ${(await res.text()).slice(0, 200)}`);
    const json = (await res.json()) as { data: { embedding: number[]; index: number }[] };
    return json.data.sort((a, b) => a.index - b.index).map((d) => d.embedding);
  }
  return null;
}

export function toPgVector(v: number[]): string {
  return `[${v.map((x) => (Number.isFinite(x) ? x.toFixed(6) : "0")).join(",")}]`;
}

export async function embedQuery(text: string): Promise<string | null> {
  try {
    const out = await embedTexts([text], "query");
    const v = out?.[0];
    if (!v || v.length !== embeddingConfig().dimensions) return null;
    return toPgVector(v);
  } catch (err) {
    console.error("[embeddings] query embedding failed; using keyword retrieval", err);
    return null;
  }
}
