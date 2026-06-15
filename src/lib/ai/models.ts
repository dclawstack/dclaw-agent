/**
 * Model catalog. Prices are USD per 1M tokens (input / output) and are used to
 * estimate run cost from OpenRouter usage. Tiers drive the router: the agent
 * starts at the cheapest tier that can plausibly handle a step and only climbs
 * when confidence/validation demands it.
 */
export type Tier = "cheap" | "mid" | "strong";

export interface ModelSpec {
  id: string; // OpenRouter model id
  tier: Tier;
  inputPer1M: number;
  outputPer1M: number;
}

export const MODELS: ModelSpec[] = [
  { id: "meta-llama/llama-3.1-8b-instruct", tier: "cheap", inputPer1M: 0.05, outputPer1M: 0.08 },
  { id: "openai/gpt-4o-mini", tier: "cheap", inputPer1M: 0.15, outputPer1M: 0.6 },
  { id: "google/gemini-2.0-flash-001", tier: "mid", inputPer1M: 0.1, outputPer1M: 0.4 },
  { id: "anthropic/claude-3.5-haiku", tier: "mid", inputPer1M: 0.8, outputPer1M: 4 },
  { id: "openai/gpt-4o", tier: "strong", inputPer1M: 2.5, outputPer1M: 10 },
  { id: "anthropic/claude-3.7-sonnet", tier: "strong", inputPer1M: 3, outputPer1M: 15 },
];

const BY_ID = new Map(MODELS.map((m) => [m.id, m]));

export function modelsForTier(tier: Tier): string[] {
  return MODELS.filter((m) => m.tier === tier).map((m) => m.id);
}

/** Cheapest model in a tier — the router's default pick for that tier. */
export function defaultModel(tier: Tier): string {
  const list = MODELS.filter((m) => m.tier === tier).sort(
    (a, b) => a.outputPer1M - b.outputPer1M,
  );
  return (list[0] ?? MODELS[0]).id;
}

export function estimateCost(
  modelId: string,
  inputTokens: number,
  outputTokens: number,
): number {
  const spec = BY_ID.get(modelId);
  // Unknown model → assume a mid-tier price so cost is never silently zero.
  const inP = spec?.inputPer1M ?? 1;
  const outP = spec?.outputPer1M ?? 3;
  return (inputTokens / 1_000_000) * inP + (outputTokens / 1_000_000) * outP;
}
