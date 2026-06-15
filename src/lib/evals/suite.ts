/**
 * Side-effect-free eval runner. Importable from both the CLI (`run.ts`) and
 * server actions / API routes without triggering any top-level execution.
 *
 * For every eval case we spin up a temporary ticket, run the real resolution
 * agent, judge the outcome, record an eval_results row, then delete the temp
 * ticket (cascade cleans run + steps) so eval traffic never pollutes the inbox.
 */
import { randomUUID } from "node:crypto";
import { eq } from "drizzle-orm";
import { getDb } from "@/lib/db";
import { evalCases, evalResults, evalSuites, tickets } from "@/lib/db/schema";
import { resolveTicket } from "@/lib/agent/resolve";
import { judgeCase } from "./judge";

const CONCURRENCY = 3;

export interface CaseOutcome {
  caseId: string;
  subject: string;
  passed: boolean;
  score: number;
  costUsd: number;
  predictedAction: string | null;
  rationale: string;
}

export interface SuiteResult {
  batchId: string;
  passed: number;
  total: number;
  passRate: number;
  costUsd: number;
  outcomes: CaseOutcome[];
}

export async function runEvalSuite(suiteId: string): Promise<SuiteResult> {
  const db = getDb();
  const batchId = randomUUID();

  const suite = await db.query.evalSuites.findFirst({ where: eq(evalSuites.id, suiteId) });
  if (!suite) throw new Error(`Eval suite ${suiteId} not found`);

  const cases = await db.select().from(evalCases).where(eq(evalCases.suiteId, suiteId));
  const outcomes: CaseOutcome[] = [];

  async function runOne(c: typeof evalCases.$inferSelect): Promise<CaseOutcome> {
    try {
      const [ticket] = await db
        .insert(tickets)
        .values({ orgId: suite!.orgId, externalId: `eval:${batchId}`, subject: c.subject, body: c.body, status: "open" })
        .returning();
      try {
        const run = await resolveTicket(ticket.id);
        const judge = await judgeCase({
          expectedAction: c.expectedAction,
          expectedResolution: c.expectedResolution,
          rubric: c.rubric,
          subject: c.subject,
          body: c.body,
          action: run.action,
          reply: run.reply,
        });
        const costUsd = run.costUsd + judge.costUsd;
        await db.insert(evalResults).values({
          suiteId, caseId: c.id, batchId, passed: judge.passed, score: judge.score,
          predictedAction: run.action, judgeRationale: judge.rationale, costUsd,
        });
        return { caseId: c.id, subject: c.subject, passed: judge.passed, score: judge.score, costUsd, predictedAction: run.action, rationale: judge.rationale };
      } finally {
        await db.delete(tickets).where(eq(tickets.id, ticket.id));
      }
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err);
      try {
        await db.insert(evalResults).values({ suiteId, caseId: c.id, batchId, passed: false, score: 0, predictedAction: null, judgeRationale: `error: ${message}`, costUsd: 0 });
      } catch {
        /* best-effort */
      }
      return { caseId: c.id, subject: c.subject, passed: false, score: 0, costUsd: 0, predictedAction: null, rationale: `error: ${message}` };
    }
  }

  let cursor = 0;
  async function worker() {
    while (cursor < cases.length) outcomes.push(await runOne(cases[cursor++]));
  }
  await Promise.all(Array.from({ length: Math.min(CONCURRENCY, cases.length) }, worker));

  const total = outcomes.length;
  const passed = outcomes.filter((o) => o.passed).length;
  const costUsd = outcomes.reduce((n, o) => n + o.costUsd, 0);
  return { batchId, passed, total, passRate: total ? passed / total : 0, costUsd, outcomes };
}
