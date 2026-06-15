import { complete, type ChatMessage, type CompletionResult } from "./openrouter";
import { defaultModel, modelsForTier, type Tier } from "./models";
import { env } from "@/lib/env";

/**
 * The router encodes "spend the fewest tokens that still gets it right":
 *  - Easy, low-stakes steps run on ONE cheap model.
 *  - If a cheap result fails a caller-supplied quality check, we climb one tier.
 *  - High-stakes steps (the resolve/escalate decision) run MULTI-MODEL CONSENSUS.
 */

export interface RouterStep {
  model: string;
  result: CompletionResult;
}

/** Run a single tier (cheapest model in it). */
export async function single(
  tier: Tier,
  messages: ChatMessage[],
  opts: { json?: boolean; temperature?: number; maxTokens?: number } = {},
): Promise<CompletionResult> {
  return complete({ model: defaultModel(tier), messages, ...opts });
}

/**
 * Try cheap; if `accept(result)` is false, retry one tier up (then strong).
 * Returns the first accepted result, or the last attempt if none pass.
 */
export async function escalating(
  messages: ChatMessage[],
  accept: (r: CompletionResult) => boolean,
  opts: { json?: boolean; temperature?: number; maxTokens?: number } = {},
): Promise<{ result: CompletionResult; tier: Tier; climbs: number }> {
  const ladder: Tier[] = ["cheap", "mid", "strong"];
  let last: CompletionResult | null = null;
  for (let i = 0; i < ladder.length; i++) {
    const result = await complete({
      model: defaultModel(ladder[i]),
      messages,
      ...opts,
    });
    last = result;
    if (accept(result)) return { result, tier: ladder[i], climbs: i };
  }
  return { result: last!, tier: "strong", climbs: ladder.length - 1 };
}

/**
 * Multi-model consensus for high-stakes decisions. Runs N distinct models in
 * parallel (one cheap + one mid + one strong by default, or a configured set)
 * so no single model's blind spot decides the outcome.
 */
export async function consensus(
  messages: ChatMessage[],
  opts: { json?: boolean; temperature?: number; maxTokens?: number } = {},
): Promise<RouterStep[]> {
  const configured = [...env.cheapModels().slice(0, 1), ...env.strongModels().slice(0, 1)];
  // Default panel: one model from each tier for genuine diversity.
  const panel =
    configured.length >= 2
      ? Array.from(new Set([defaultModel("cheap"), defaultModel("mid"), defaultModel("strong")]))
      : Array.from(new Set([defaultModel("cheap"), defaultModel("mid"), defaultModel("strong")]));

  const results = await Promise.allSettled(
    panel.map((model) => complete({ model, messages, ...opts })),
  );
  return results
    .filter((r): r is PromiseFulfilledResult<CompletionResult> => r.status === "fulfilled")
    .map((r) => ({ model: r.value.model, result: r.value }));
}

export function totalCost(steps: { result: CompletionResult }[]): number {
  return steps.reduce((n, s) => n + s.result.costUsd, 0);
}

export { modelsForTier };
