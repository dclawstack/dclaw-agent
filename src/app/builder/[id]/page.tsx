import Link from "next/link";
import { notFound } from "next/navigation";
import {
  getAgentWithExecutions,
  getExecutionWithSteps,
} from "@/lib/builder/queries";
import type { AgentGraph } from "@/lib/builder/types";
import { Editor } from "@/components/builder/editor";
import { Trace, type TraceStep } from "@/components/builder/trace";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge, statusTone } from "@/components/ui/badge";
import { formatUsd, relativeTime } from "@/lib/utils";

export const dynamic = "force-dynamic";

export default async function BuilderAgentPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ trace?: string }>;
}) {
  const { id } = await params;
  const { trace } = await searchParams;
  const result = await getAgentWithExecutions(id);
  if (!result) notFound();
  const { agent, executions } = result;

  const traceExec = trace ? await getExecutionWithSteps(trace) : null;
  const steps: TraceStep[] = (traceExec?.steps ?? []).map((s) => ({
    idx: s.idx,
    nodeId: s.nodeId,
    nodeType: s.nodeType,
    label: s.label,
    model: s.model,
    output: s.output,
    costUsd: s.costUsd,
    latencyMs: s.latencyMs,
  }));

  return (
    <div className="flex h-screen flex-col">
      <div className="h-[70vh] min-h-[480px] shrink-0">
        <Editor
          agent={{
            id: agent.id,
            name: agent.name,
            graph: agent.graph as AgentGraph,
            status: agent.status,
          }}
        />
      </div>

      <div className="flex-1 overflow-y-auto bg-bg px-8 py-8">
        <div className="mx-auto max-w-6xl space-y-6">
          {traceExec ? (
            <Card>
              <CardHeader className="flex items-center justify-between">
                <CardTitle>Execution trace</CardTitle>
                <Link href={`/builder/${id}`} className="text-xs text-muted hover:text-fg">
                  Close
                </Link>
              </CardHeader>
              <CardContent className="px-0">
                <Trace steps={steps} />
              </CardContent>
            </Card>
          ) : null}

          <Card>
            <CardHeader>
              <CardTitle>Recent executions</CardTitle>
            </CardHeader>
            <CardContent className="px-0">
              {executions.length === 0 ? (
                <div className="px-5 py-8 text-center text-sm text-muted">No runs yet.</div>
              ) : (
                <table className="w-full text-sm">
                  <tbody>
                    {executions.map((e) => (
                      <tr
                        key={e.id}
                        className="border-b border-border/50 last:border-0 hover:bg-surface-2"
                      >
                        <td className="px-5 py-3">
                          <Badge tone={statusTone(e.status)}>{e.status}</Badge>
                        </td>
                        <td className="px-5 py-3 text-muted">{formatUsd(e.costUsd)}</td>
                        <td className="px-5 py-3 text-muted">{e.latencyMs}ms</td>
                        <td className="px-5 py-3 text-right text-muted">
                          {relativeTime(e.createdAt)}
                        </td>
                        <td className="px-5 py-3 text-right">
                          <Link
                            href={`/builder/${id}?trace=${e.id}`}
                            className="text-brand hover:underline"
                          >
                            Trace
                          </Link>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}
