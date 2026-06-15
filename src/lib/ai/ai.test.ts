import { test } from "node:test";
import assert from "node:assert/strict";
import { estimateCost, defaultModel, modelsForTier, MODELS } from "./models";
import { parseJson } from "./openrouter";

test("estimateCost: known model uses its per-1M pricing", () => {
  // gpt-4o-mini: in 0.15, out 0.60 per 1M
  const cost = estimateCost("openai/gpt-4o-mini", 1_000_000, 1_000_000);
  assert.ok(Math.abs(cost - (0.15 + 0.6)) < 1e-9);
});

test("estimateCost: zero tokens => zero cost", () => {
  assert.equal(estimateCost("openai/gpt-4o-mini", 0, 0), 0);
});

test("estimateCost: unknown model falls back to non-zero mid price", () => {
  const cost = estimateCost("some/unknown-model", 1_000_000, 0);
  assert.ok(cost > 0, "unknown model cost must never be silently zero");
});

test("defaultModel picks the cheapest model in each tier", () => {
  const cheap = defaultModel("cheap");
  const cheapSpecs = MODELS.filter((m) => m.tier === "cheap");
  const minOut = Math.min(...cheapSpecs.map((m) => m.outputPer1M));
  assert.equal(MODELS.find((m) => m.id === cheap)!.outputPer1M, minOut);
});

test("modelsForTier returns only ids of that tier", () => {
  for (const tier of ["cheap", "mid", "strong"] as const) {
    for (const id of modelsForTier(tier)) {
      assert.equal(MODELS.find((m) => m.id === id)!.tier, tier);
    }
  }
});

test("tiers form an ascending cost ladder (cheap < strong on average)", () => {
  const avg = (t: "cheap" | "mid" | "strong") => {
    const s = MODELS.filter((m) => m.tier === t);
    return s.reduce((n, m) => n + m.outputPer1M, 0) / s.length;
  };
  assert.ok(avg("cheap") < avg("mid"));
  assert.ok(avg("mid") < avg("strong"));
});

test("parseJson: extracts object from fenced code block", () => {
  const out = parseJson<{ action: string }>('```json\n{"action":"resolve"}\n```');
  assert.equal(out?.action, "resolve");
});

test("parseJson: extracts object embedded in prose", () => {
  const out = parseJson<{ confidence: number }>('Sure! {"confidence": 0.9} hope that helps');
  assert.equal(out?.confidence, 0.9);
});

test("parseJson: returns null on non-JSON", () => {
  assert.equal(parseJson("no json here"), null);
});
