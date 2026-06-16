import { env } from "@/lib/env";
import { estimateCost } from "./models";

export interface ChatMessage {
  role: "system" | "user" | "assistant";
  content: string;
}

export interface CompletionResult {
  model: string;
  text: string;
  inputTokens: number;
  outputTokens: number;
  costUsd: number;
  latencyMs: number;
}

interface CompleteOpts {
  model: string;
  messages: ChatMessage[];
  temperature?: number;
  maxTokens?: number;
  /** Force a JSON object response. */
  json?: boolean;
}

const OPENROUTER_URL = "https://openrouter.ai/api/v1/chat/completions";

/**
 * Single OpenRouter chat completion with cost + latency accounting.
 * Retries once on transient (429/5xx) errors.
 */
export async function complete(opts: CompleteOpts): Promise<CompletionResult> {
  const started = nowMs();
  const body: Record<string, unknown> = {
    model: opts.model,
    messages: opts.messages,
    temperature: opts.temperature ?? 0.2,
    max_tokens: opts.maxTokens ?? 1024,
  };
  if (opts.json) body.response_format = { type: "json_object" };

  let lastErr: unknown;
  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      const res = await fetch(OPENROUTER_URL, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${env.openRouterKey()}`,
          "Content-Type": "application/json",
          "HTTP-Referer": env.appUrl(),
          "X-Title": "Resolve - AI Support Agent",
        },
        body: JSON.stringify(body),
      });

      if (!res.ok) {
        const errText = await res.text();
        if ((res.status === 429 || res.status >= 500) && attempt === 0) {
          await sleep(400);
          continue;
        }
        throw new Error(`OpenRouter ${res.status}: ${errText.slice(0, 300)}`);
      }

      const data = (await res.json()) as OpenRouterResponse;
      const text = data.choices?.[0]?.message?.content ?? "";
      const inTok = data.usage?.prompt_tokens ?? estimateTokens(opts.messages);
      const outTok = data.usage?.completion_tokens ?? estimateTokens([
        { role: "assistant", content: text },
      ]);
      return {
        model: opts.model,
        text,
        inputTokens: inTok,
        outputTokens: outTok,
        costUsd: estimateCost(opts.model, inTok, outTok),
        latencyMs: nowMs() - started,
      };
    } catch (err) {
      lastErr = err;
      if (attempt === 0) {
        await sleep(400);
        continue;
      }
    }
  }
  throw lastErr instanceof Error ? lastErr : new Error(String(lastErr));
}

/** Parse a JSON object out of a model response, tolerating code fences / prose. */
export function parseJson<T>(text: string): T | null {
  const fenced = text.match(/```(?:json)?\s*([\s\S]*?)```/);
  const candidate = fenced ? fenced[1] : text;
  const start = candidate.indexOf("{");
  const end = candidate.lastIndexOf("}");
  if (start === -1 || end === -1) return null;
  try {
    return JSON.parse(candidate.slice(start, end + 1)) as T;
  } catch {
    return null;
  }
}

interface OpenRouterResponse {
  choices?: { message?: { content?: string } }[];
  usage?: { prompt_tokens?: number; completion_tokens?: number };
}

// Rough token estimate (~4 chars/token) for the rare case usage is absent.
function estimateTokens(messages: ChatMessage[]): number {
  const chars = messages.reduce((n, m) => n + m.content.length, 0);
  return Math.ceil(chars / 4);
}

function sleep(ms: number) {
  return new Promise((r) => setTimeout(r, ms));
}

function nowMs(): number {
  return typeof performance !== "undefined" ? performance.now() : Date.now();
}
