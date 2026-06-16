import { getDb } from "@/lib/db";
import { builderAgents, builderExecutions, builderExecutionSteps } from "@/lib/db/schema";
import { eq } from "drizzle-orm";
import { single, consensus } from "@/lib/ai/router";
import type { AgentGraph, BuilderNode } from "./types";
import { runTool } from "./tools";

export interface RunResult {
  executionId: string;
  status: "succeeded" | "failed";
  output: unknown;
  costUsd: number;
  error?: string;
}

const MAX_STEPS = 50;

/** Replace {{var}} tokens with stringified context values. */
function template(str: string, ctx: Record<string, unknown>): string {
  return String(str ?? "").replace(/\{\{\s*([\w.]+)\s*\}\}/g, (_m, k) => {
    const v = ctx[k];
    return v === undefined || v === null ? "" : typeof v === "object" ? JSON.stringify(v) : String(v);
  });
}

function resolveSide(s: string, ctx: Record<string, unknown>): string {
  const t = template(s, ctx).trim();
  return t;
}

function evalCondition(left: string, op: string, right: string, ctx: Record<string, unknown>): boolean {
  const l = resolveSide(left, ctx);
  const r = resolveSide(right, ctx);
  const ln = Number(l), rn = Number(r);
  const numeric = !Number.isNaN(ln) && !Number.isNaN(rn);
  switch (op) {
    case ">": return numeric && ln > rn;
    case ">=": return numeric && ln >= rn;
    case "<": return numeric && ln < rn;
    case "<=": return numeric && ln <= rn;
    case "==": return numeric ? ln === rn : l === r;
    case "!=": return numeric ? ln !== rn : l !== r;
    case "contains": return l.toLowerCase().includes(r.toLowerCase());
    default: return false;
  }
}

/**
 * Execute a builder agent graph. Feed-forward traversal from the input node,
 * carrying a variable context; LLM nodes call OpenRouter (tier or consensus),
 * tool nodes call the sandboxed registry, conditions branch. Every node is
 * persisted as a builder_execution_step for the trace viewer.
 */
export async function runAgentGraph(
  agentId: string,
  input: Record<string, unknown>,
  opts: { orgId: string; source?: "ui" | "api" },
): Promise<RunResult> {
  const db = getDb();
  const agent = await db.query.builderAgents.findFirst({ where: eq(builderAgents.id, agentId) });
  if (!agent) throw new Error(`Agent ${agentId} not found`);
  if (agent.orgId !== opts.orgId) throw new Error("Agent not in this org");

  const graph = agent.graph as AgentGraph;
  const nodes = new Map(graph.nodes.map((n) => [n.id, n]));
  const outgoing = new Map<string, AgentGraph["edges"]>();
  for (const e of graph.edges) {
    if (!outgoing.has(e.source)) outgoing.set(e.source, []);
    outgoing.get(e.source)!.push(e);
  }
  const start = graph.nodes.find((n) => n.type === "input") ?? graph.nodes[0];

  const [exec] = await db
    .insert(builderExecutions)
    .values({ agentId, orgId: opts.orgId, status: "running", input, source: opts.source ?? "ui" })
    .returning();

  const ctx: Record<string, unknown> = { ...input };
  const memory = new Map<string, unknown>();
  let idx = 0, cost = 0, inTok = 0, outTok = 0, latency = 0;
  let finalOutput: unknown = null;

  const persist = async (node: BuilderNode, label: string, model: string | null, output: unknown, usage?: { costUsd: number; inputTokens: number; outputTokens: number; latencyMs: number }) => {
    if (usage) { cost += usage.costUsd; inTok += usage.inputTokens; outTok += usage.outputTokens; latency += usage.latencyMs; }
    await db.insert(builderExecutionSteps).values({
      executionId: exec.id, idx: idx++, nodeId: node.id, nodeType: node.type, label,
      model, output: output as object, costUsd: usage?.costUsd ?? 0, latencyMs: Math.round(usage?.latencyMs ?? 0),
    });
  };

  try {
    const queue: string[] = start ? [start.id] : [];
    const visited = new Set<string>();
    let guard = 0;

    while (queue.length && guard++ < MAX_STEPS) {
      const id = queue.shift()!;
      if (visited.has(id)) continue;
      visited.add(id);
      const node = nodes.get(id);
      if (!node) continue;
      const d = node.data as Record<string, unknown>;
      let branch: "true" | "false" | null = null;

      switch (node.type) {
        case "input":
          await persist(node, "Input received", null, { input });
          break;
        case "llm": {
          const prompt = template(String(d.prompt ?? ""), ctx);
          const tier = (d.tier as string) ?? "cheap";
          let text = "", usage = { costUsd: 0, inputTokens: 0, outputTokens: 0, latencyMs: 0 }, model = tier;
          if (tier === "consensus") {
            const panel = await consensus([{ role: "user", content: prompt }], { maxTokens: 800 });
            text = panel[0]?.result.text ?? "";
            for (const p of panel) { usage.costUsd += p.result.costUsd; usage.inputTokens += p.result.inputTokens; usage.outputTokens += p.result.outputTokens; usage.latencyMs = Math.max(usage.latencyMs, p.result.latencyMs); }
            model = panel.map((p) => p.model).join(",");
          } else {
            const r = await single(tier as "cheap" | "mid" | "strong", [{ role: "user", content: prompt }], { maxTokens: 800 });
            text = r.text; usage = { costUsd: r.costUsd, inputTokens: r.inputTokens, outputTokens: r.outputTokens, latencyMs: r.latencyMs }; model = r.model;
          }
          if (d.outputVar) ctx[String(d.outputVar)] = text;
          await persist(node, `LLM (${tier})`, model, { prompt, response: text }, usage);
          break;
        }
        case "tool": {
          const args: Record<string, unknown> = {};
          for (const [k, v] of Object.entries((d.args as Record<string, string>) ?? {})) args[k] = template(String(v), ctx);
          const res = await runTool(String(d.tool), args);
          if (d.outputVar) ctx[String(d.outputVar)] = res.value;
          await persist(node, `Tool: ${d.tool}`, null, { args, result: res });
          break;
        }
        case "condition": {
          const result = evalCondition(String(d.left ?? ""), String(d.op ?? "=="), String(d.right ?? ""), ctx);
          branch = result ? "true" : "false";
          await persist(node, `Condition ${d.left} ${d.op} ${d.right}`, null, { result, branch });
          break;
        }
        case "memory": {
          if (d.op === "set") memory.set(String(d.key), ctx[String(d.var)]);
          else if (d.op === "get") ctx[String(d.var)] = memory.get(String(d.key));
          await persist(node, `Memory ${d.op} ${d.key}`, null, { op: d.op, key: d.key });
          break;
        }
        case "output": {
          finalOutput = template(String(d.template ?? ""), ctx);
          await persist(node, "Output", null, { output: finalOutput });
          break;
        }
      }

      // enqueue successors (condition follows only its branch)
      for (const e of outgoing.get(id) ?? []) {
        if (node.type === "condition" && e.sourceHandle && e.sourceHandle !== branch) continue;
        queue.push(e.target);
      }
    }

    await db.update(builderExecutions).set({
      status: "succeeded", output: finalOutput as object, costUsd: cost, inputTokens: inTok,
      outputTokens: outTok, latencyMs: Math.round(latency), finishedAt: new Date(),
    }).where(eq(builderExecutions.id, exec.id));

    return { executionId: exec.id, status: "succeeded", output: finalOutput, costUsd: cost };
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    await db.update(builderExecutions).set({ status: "failed", error: msg, costUsd: cost, finishedAt: new Date() }).where(eq(builderExecutions.id, exec.id));
    return { executionId: exec.id, status: "failed", output: null, costUsd: cost, error: msg };
  }
}
