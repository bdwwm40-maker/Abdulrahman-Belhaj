import "server-only";
import Anthropic from "@anthropic-ai/sdk";
import { llmConfig } from "@/lib/env";

/**
 * Provider-agnostic streaming completion. Keys are read from the server
 * environment only; nothing here is ever bundled for the browser.
 *
 * - "anthropic": official SDK, Claude model (default `claude-opus-5-5`),
 *   effort from LLM_EFFORT, cached system prompt, and server-side refusal
 *   fallbacks (`fallbacks: "default"`) on models that support them.
 * - "openai-compatible": any server exposing /chat/completions (self-hosted
 *   or other vendors), configured with OPENAI_COMPATIBLE_BASE_URL.
 */

export type ChatTurn = { role: "user" | "assistant"; content: string };

export type CompletionResult = {
  text: string;
  model: string;
  provider: string;
  inputTokens: number | null;
  outputTokens: number | null;
  refused: boolean;
  truncated: boolean;
};

export class LlmError extends Error {
  constructor(
    public code: "not_configured" | "auth" | "rate_limited" | "overloaded" | "unreachable" | "bad_request" | "failed",
    message: string,
  ) {
    super(message);
  }
}

const EFFORTS = ["low", "medium", "high", "xhigh", "max"] as const;
type Effort = (typeof EFFORTS)[number];

// Models documented to accept `fallbacks: "default"` with the
// server-side-fallback-2026-07-01 beta.
const FALLBACK_MODELS = ["claude-fable-5-2", "claude-fable-5-1", "claude-opus-5-5", "claude-opus-5", "claude-sonnet-5-5"];

function fallbacksEnabled(model: string): boolean {
  const pref = (process.env.LLM_FALLBACKS ?? "default").trim().toLowerCase();
  if (pref === "off" || pref === "none" || pref === "false") return false;
  return FALLBACK_MODELS.includes(model);
}

export async function streamCompletion(opts: {
  system: string;
  turns: ChatTurn[];
  maxTokens?: number;
  signal?: AbortSignal;
  onText: (delta: string) => void;
}): Promise<CompletionResult> {
  const cfg = llmConfig();
  if (!cfg.configured) throw new LlmError("not_configured", "LLM provider is not configured");
  if (cfg.provider === "anthropic") return streamAnthropic(cfg, opts);
  return streamOpenAiCompatible(cfg, opts);
}

async function streamAnthropic(
  cfg: ReturnType<typeof llmConfig>,
  opts: { system: string; turns: ChatTurn[]; maxTokens?: number; signal?: AbortSignal; onText: (d: string) => void },
): Promise<CompletionResult> {
  const usesAuthToken = !process.env.ANTHROPIC_API_KEY?.trim() && Boolean(process.env.ANTHROPIC_AUTH_TOKEN?.trim());
  const client = new Anthropic(usesAuthToken ? { authToken: cfg.apiKey, apiKey: null } : { apiKey: cfg.apiKey });
  const effort: Effort = (EFFORTS as readonly string[]).includes(cfg.effort) ? (cfg.effort as Effort) : "medium";
  const fallbacks = fallbacksEnabled(cfg.model);

  try {
    const stream = client.beta.messages.stream(
      {
        model: cfg.model,
        max_tokens: opts.maxTokens ?? 16000,
        output_config: { effort },
        // Stable system prompt first, marked for prompt caching; the per-request
        // library excerpts live in the user turn after it.
        system: [{ type: "text", text: opts.system, cache_control: { type: "ephemeral" } }],
        messages: opts.turns.map((t) => ({ role: t.role, content: t.content })),
        ...(fallbacks ? { betas: ["server-side-fallback-2026-07-01"], fallbacks: "default" as const } : {}),
      },
      { signal: opts.signal },
    );

    for await (const event of stream) {
      if (event.type === "content_block_delta" && event.delta.type === "text_delta") {
        opts.onText(event.delta.text);
      }
    }
    const message = await stream.finalMessage();
    const text = message.content
      .filter((b): b is Extract<typeof b, { type: "text" }> => b.type === "text")
      .map((b) => b.text)
      .join("");
    return {
      text,
      model: message.model,
      provider: "anthropic",
      inputTokens: (message.usage.input_tokens ?? 0) + (message.usage.cache_read_input_tokens ?? 0) + (message.usage.cache_creation_input_tokens ?? 0),
      outputTokens: message.usage.output_tokens ?? null,
      // After any server-side fallback, a refusal here means the whole chain declined.
      refused: message.stop_reason === "refusal",
      truncated: message.stop_reason === "max_tokens",
    };
  } catch (err) {
    if (opts.signal?.aborted) throw err;
    if (err instanceof Anthropic.AuthenticationError || err instanceof Anthropic.PermissionDeniedError) {
      throw new LlmError("auth", "The LLM API key was rejected");
    }
    if (err instanceof Anthropic.RateLimitError) throw new LlmError("rate_limited", "LLM rate limit reached");
    if (err instanceof Anthropic.APIConnectionError) throw new LlmError("unreachable", "Could not reach the LLM API");
    if (err instanceof Anthropic.BadRequestError) throw new LlmError("bad_request", err.message);
    if (err instanceof Anthropic.InternalServerError) throw new LlmError("overloaded", err.message);
    if (err instanceof Anthropic.APIError) throw new LlmError("failed", err.message);
    throw err;
  }
}

async function streamOpenAiCompatible(
  cfg: ReturnType<typeof llmConfig>,
  opts: { system: string; turns: ChatTurn[]; maxTokens?: number; signal?: AbortSignal; onText: (d: string) => void },
): Promise<CompletionResult> {
  let res: Response;
  try {
    res = await fetch(`${cfg.baseUrl!.replace(/\/$/, "")}/chat/completions`, {
      method: "POST",
      headers: { "Content-Type": "application/json", ...(cfg.apiKey ? { Authorization: `Bearer ${cfg.apiKey}` } : {}) },
      body: JSON.stringify({
        model: cfg.model,
        stream: true,
        stream_options: { include_usage: true },
        max_tokens: opts.maxTokens ?? 8000,
        messages: [{ role: "system", content: opts.system }, ...opts.turns],
      }),
      signal: opts.signal,
    });
  } catch (err) {
    if (opts.signal?.aborted) throw err;
    throw new LlmError("unreachable", "Could not reach the LLM API");
  }
  if (res.status === 401 || res.status === 403) throw new LlmError("auth", "The LLM API key was rejected");
  if (res.status === 429) throw new LlmError("rate_limited", "LLM rate limit reached");
  if (!res.ok || !res.body) throw new LlmError(res.status >= 500 ? "overloaded" : "failed", `LLM request failed (${res.status})`);

  let text = "";
  let inputTokens: number | null = null;
  let outputTokens: number | null = null;
  let finish: string | null = null;
  const reader = res.body.pipeThrough(new TextDecoderStream()).getReader();
  let buf = "";
  for (;;) {
    const { value, done } = await reader.read();
    if (done) break;
    buf += value;
    const lines = buf.split("\n");
    buf = lines.pop() ?? "";
    for (const line of lines) {
      const trimmed = line.trim();
      if (!trimmed.startsWith("data:")) continue;
      const data = trimmed.slice(5).trim();
      if (data === "[DONE]") continue;
      try {
        const json = JSON.parse(data) as {
          choices?: { delta?: { content?: string }; finish_reason?: string | null }[];
          usage?: { prompt_tokens?: number; completion_tokens?: number };
        };
        const delta = json.choices?.[0]?.delta?.content;
        if (delta) {
          text += delta;
          opts.onText(delta);
        }
        finish = json.choices?.[0]?.finish_reason ?? finish;
        if (json.usage) {
          inputTokens = json.usage.prompt_tokens ?? inputTokens;
          outputTokens = json.usage.completion_tokens ?? outputTokens;
        }
      } catch {
        // ignore keep-alive or malformed lines
      }
    }
  }
  return {
    text,
    model: cfg.model,
    provider: "openai-compatible",
    inputTokens,
    outputTokens,
    refused: finish === "content_filter",
    truncated: finish === "length",
  };
}
