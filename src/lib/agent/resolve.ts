import { getDb } from "@/lib/db";
import {
  agentRuns,
  escalations,
  runSteps,
  ticketMessages,
  tickets,
  organizations,
} from "@/lib/db/schema";
import { eq } from "drizzle-orm";
import { retrieve } from "@/lib/ai/retrieval";
import { consensus, escalating, single } from "@/lib/ai/router";
import { parseJson } from "@/lib/ai/openrouter";
import { critiquePrompt, decidePrompt, draftPrompt, type TicketInput } from "./prompts";

interface DraftJson {
  reply: string;
  citations: number[];
  confidence: number;
  needs_human: boolean;
  reason: string;
}
interface CritiqueJson {
  grounded: boolean;
  issues: string[];
  adjusted_confidence: number;
}
interface DecideJson {
  action: "resolve" | "escalate";
  confidence: number;
  reason: string;
}

export interface ResolveResult {
  runId: string;
  action: "resolved" | "escalated";
  confidence: number;
  reply: string;
  costUsd: number;
}

/**
 * The resolution agent. Every step is persisted to run_steps as it happens so a
 * run is inspectable (and resumable) even if the serverless function dies.
 */
export async function resolveTicket(ticketId: string): Promise<ResolveResult> {
  const db = getDb();

  const ticket = (await db.query.tickets.findFirst({
    where: eq(tickets.id, ticketId),
  })) as typeof tickets.$inferSelect | undefined;
  if (!ticket) throw new Error(`Ticket ${ticketId} not found`);

  const org = (await db.query.organizations.findFirst({
    where: eq(organizations.id, ticket.orgId),
  })) as typeof organizations.$inferSelect | undefined;
  const threshold = org?.resolutionThreshold ?? 0.72;

  const [run] = await db
    .insert(agentRuns)
    .values({ ticketId, orgId: ticket.orgId, status: "running" })
    .returning();
  await db.update(tickets).set({ status: "in_progress" }).where(eq(tickets.id, ticketId));

  const input: TicketInput = {
    subject: ticket.subject,
    body: ticket.body,
    customerName: ticket.customerName,
  };
  const query = `${ticket.subject}\n${ticket.body}`;
  let idx = 0;
  let cost = 0;
  let inTok = 0;
  let outTok = 0;
  let latency = 0;
  const route: Record<string, unknown> = {};

  const persistStep = async (
    type: "retrieve" | "draft" | "critique" | "consensus" | "decide",
    label: string,
    model: string | null,
    output: unknown,
    usage?: { inputTokens: number; outputTokens: number; costUsd: number; latencyMs: number },
  ) => {
    if (usage) {
      cost += usage.costUsd;
      inTok += usage.inputTokens;
      outTok += usage.outputTokens;
      latency += usage.latencyMs;
    }
    await db.insert(runSteps).values({
      runId: run.id,
      idx: idx++,
      type,
      label,
      model,
      output: output as object,
      inputTokens: usage?.inputTokens ?? 0,
      outputTokens: usage?.outputTokens ?? 0,
      costUsd: usage?.costUsd ?? 0,
      latencyMs: Math.round(usage?.latencyMs ?? 0),
    });
  };

  try {
    // 1) RETRIEVE
    const articles = await retrieve(ticket.orgId, query, 5);
    await persistStep("retrieve", `Retrieved ${articles.length} KB articles`, null, {
      articles: articles.map((a) => ({ title: a.title, rank: a.rank })),
    });

    // 2) DRAFT — cheap first, climb if confidence missing/low or reply empty.
    const drafted = await escalating(
      draftPrompt(input, articles),
      (r) => {
        const j = parseJson<DraftJson>(r.text);
        return !!j && j.reply.trim().length > 0 && typeof j.confidence === "number" && j.confidence >= 0.5;
      },
      { json: true, maxTokens: 900 },
    );
    const draft = parseJson<DraftJson>(drafted.result.text) ?? {
      reply: drafted.result.text,
      citations: [],
      confidence: 0.3,
      needs_human: true,
      reason: "unparseable draft",
    };
    route.draft = { model: drafted.result.model, tierClimbs: drafted.climbs };
    await persistStep("draft", `Drafted reply (climbed ${drafted.climbs} tier(s))`, drafted.result.model, draft, drafted.result);

    // 3) CRITIQUE — single mid-tier QA pass.
    const crit = await single("mid", critiquePrompt(input, draft.reply, articles), { json: true, maxTokens: 500 });
    const critique = parseJson<CritiqueJson>(crit.text) ?? { grounded: false, issues: ["unparseable critique"], adjusted_confidence: draft.confidence };
    route.critique = { model: crit.model };
    await persistStep("critique", `QA review — grounded=${critique.grounded}, ${critique.issues.length} issue(s)`, crit.model, critique, crit);

    // 4) CONSENSUS DECIDE — multi-model panel votes resolve vs escalate.
    const panel = await consensus(decidePrompt(input, draft.reply, critique.issues), { json: true, maxTokens: 300 });
    const votes = panel.map((p) => ({ model: p.model, decision: parseJson<DecideJson>(p.result.text) }));
    for (const p of panel) {
      cost += p.result.costUsd;
      inTok += p.result.inputTokens;
      outTok += p.result.outputTokens;
      latency += p.result.latencyMs;
    }
    const valid = votes.filter((v) => v.decision);
    const resolveVotes = valid.filter((v) => v.decision!.action === "resolve").length;
    const avgConf = valid.length ? valid.reduce((n, v) => n + (v.decision!.confidence ?? 0), 0) / valid.length : 0;
    // Blend the panel's confidence with the QA-adjusted confidence (conservative: min-leaning average).
    const confidence = Math.min(avgConf, critique.adjusted_confidence ?? avgConf, draft.confidence ?? avgConf) * 0.5 + avgConf * 0.5;
    const majorityResolve = resolveVotes > valid.length / 2;
    route.consensus = { models: votes.map((v) => v.model), resolveVotes, total: valid.length };
    await persistStep("consensus", `Panel voted ${resolveVotes}/${valid.length} resolve`, panel.map((p) => p.model).join(","), votes, undefined);

    // 5) DECIDE
    const shouldResolve = majorityResolve && critique.grounded && !draft.needs_human && confidence >= threshold;
    await persistStep("decide", shouldResolve ? "Auto-resolve (above threshold)" : "Escalate to human", null, {
      shouldResolve, confidence, threshold, majorityResolve, grounded: critique.grounded, needsHuman: draft.needs_human,
    });

    if (shouldResolve) {
      await db.insert(ticketMessages).values({ ticketId, role: "agent", body: draft.reply });
      await db.update(tickets).set({ status: "resolved", updatedAt: new Date() }).where(eq(tickets.id, ticketId));
      await finishRun(run.id, "resolved", confidence, draft.reply, false, route, inTok, outTok, cost, latency);
      return { runId: run.id, action: "resolved", confidence, reply: draft.reply, costUsd: cost };
    }

    const reason = !critique.grounded ? "reply not fully grounded in KB" : draft.needs_human ? draft.reason : `confidence ${confidence.toFixed(2)} < threshold ${threshold}`;
    await db.insert(escalations).values({ ticketId, runId: run.id, reason, draftReply: draft.reply, status: "pending" });
    await db.update(tickets).set({ status: "escalated", updatedAt: new Date() }).where(eq(tickets.id, ticketId));
    await finishRun(run.id, "escalated", confidence, draft.reply, true, route, inTok, outTok, cost, latency);
    return { runId: run.id, action: "escalated", confidence, reply: draft.reply, costUsd: cost };
  } catch (err) {
    await db
      .update(agentRuns)
      .set({ status: "failed", error: err instanceof Error ? err.message : String(err), finishedAt: new Date(), costUsd: cost })
      .where(eq(agentRuns.id, run.id));
    throw err;
  }
}

async function finishRun(
  runId: string,
  status: "resolved" | "escalated",
  confidence: number,
  resolutionText: string,
  escalated: boolean,
  route: Record<string, unknown>,
  inTok: number,
  outTok: number,
  cost: number,
  latency: number,
) {
  await getDb()
    .update(agentRuns)
    .set({
      status,
      confidence,
      resolutionText,
      escalated,
      modelRoute: route,
      inputTokens: inTok,
      outputTokens: outTok,
      costUsd: cost,
      latencyMs: Math.round(latency),
      finishedAt: new Date(),
    })
    .where(eq(agentRuns.id, runId));
}
