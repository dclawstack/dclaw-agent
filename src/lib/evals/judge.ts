/**
 * LLM-as-judge for eval cases.
 *
 * Combines a deterministic action check (did the agent resolve vs escalate as
 * expected?) with a single strong-model rubric score. The action check is the
 * hard gate: if the agent took the wrong action the case fails regardless of
 * how good the reply reads, and the score is capped low.
 */
import { complete, parseJson } from "../ai/openrouter";
import { defaultModel } from "../ai/models";

/** Normalized expected action — eval cases store "resolve" | "escalate". */
type ExpectedAction = "resolve" | "escalate";
/** ResolveResult.action is the past-tense form. */
type ActualAction = "resolved" | "escalated";

export interface JudgeCaseArgs {
  expectedAction: string; // "resolve" | "escalate"
  expectedResolution?: string | null;
  rubric?: string | null;
  subject: string;
  body: string;
  action: ActualAction;
  reply: string;
}

export interface JudgeResult {
  passed: boolean;
  score: number;
  rationale: string;
  costUsd: number;
}

interface JudgeJson {
  score: number;
  rationale: string;
}

/** Does the agent's past-tense action satisfy the expected action? */
function actionMatches(expected: string, actual: ActualAction): boolean {
  const want = (expected.trim().toLowerCase() as ExpectedAction) === "escalate"
    ? "escalated"
    : "resolved";
  return actual === want;
}

function clamp01(n: number): number {
  if (!Number.isFinite(n)) return 0;
  return Math.max(0, Math.min(1, n));
}

export async function judgeCase(args: JudgeCaseArgs): Promise<JudgeResult> {
  const matches = actionMatches(args.expectedAction, args.action);

  const model = defaultModel("strong");
  const sys =
    "You are a strict QA judge for an AI customer-support agent. " +
    "Given the customer ticket, the expected outcome, a grading rubric, and the agent's actual outcome, " +
    "score from 0 to 1 how well the agent's outcome matches what was expected. " +
    "Reward correct action (resolve vs escalate), factual grounding, helpfulness, and tone. " +
    'Respond with ONLY a JSON object: {"score": number between 0 and 1, "rationale": "one or two sentences"}.';

  const expectedActionNorm =
    args.expectedAction.trim().toLowerCase() === "escalate"
      ? "escalate"
      : "resolve";

  const user = [
    `TICKET SUBJECT: ${args.subject}`,
    `TICKET BODY: ${args.body}`,
    "",
    `EXPECTED ACTION: ${expectedActionNorm}`,
    `EXPECTED RESOLUTION: ${args.expectedResolution ?? "(none provided)"}`,
    `RUBRIC: ${args.rubric ?? "(none provided)"}`,
    "",
    `AGENT ACTION: ${args.action}`,
    `AGENT REPLY: ${args.reply || "(empty)"}`,
  ].join("\n");

  const completion = await complete({
    model,
    json: true,
    maxTokens: 400,
    messages: [
      { role: "system", content: sys },
      { role: "user", content: user },
    ],
  });

  const parsed = parseJson<JudgeJson>(completion.text);
  const rawScore = clamp01(parsed?.score ?? 0);
  const rationale =
    parsed?.rationale?.trim() ||
    (parsed
      ? "Judge returned no rationale."
      : "Judge response could not be parsed as JSON.");

  // Deterministic action gate: on mismatch the case fails and score is capped.
  if (!matches) {
    return {
      passed: false,
      score: Math.min(rawScore, 0.4),
      rationale: `Action mismatch (expected ${expectedActionNorm}, got ${args.action}). ${rationale}`,
      costUsd: completion.costUsd,
    };
  }

  const passed = rawScore >= 0.7;
  return {
    passed,
    score: rawScore,
    rationale,
    costUsd: completion.costUsd,
  };
}
