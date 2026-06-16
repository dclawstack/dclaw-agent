import { NextResponse } from "next/server";
import { authenticateApiKey } from "@/lib/apikey";
import { runAgentGraph } from "@/lib/builder/engine";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

// POST /api/v1/agents/:id/run  { input: {...} }  →  runs the agent, returns output + trace ref.
export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const orgId = await authenticateApiKey(req.headers.get("authorization"));
  if (!orgId) return NextResponse.json({ error: "unauthorized" }, { status: 401 });

  const { id } = await params;
  let body: { input?: Record<string, unknown> } = {};
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "invalid JSON body" }, { status: 400 });
  }

  try {
    const res = await runAgentGraph(id, body.input ?? {}, { orgId, source: "api" });
    if (res.status === "failed") {
      return NextResponse.json({ error: res.error ?? "execution failed", executionId: res.executionId }, { status: 500 });
    }
    return NextResponse.json({
      executionId: res.executionId,
      status: res.status,
      output: res.output,
      costUsd: res.costUsd,
    });
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    const status = msg.includes("not found") || msg.includes("not in this org") ? 404 : 500;
    return NextResponse.json({ error: msg }, { status });
  }
}
