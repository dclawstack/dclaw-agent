import Link from "next/link";
import { getCurrentOrg } from "@/lib/auth";
import { dashboardMetrics, recentRuns } from "@/lib/queries";
import { Card, CardContent, CardHeader, CardTitle, Stat } from "@/components/ui/card";
import { Badge, statusTone } from "@/components/ui/badge";
import { PageHeader } from "@/components/page-header";
import { RunAllButton } from "@/components/run-all-button";
import { cn, formatUsd, pct, relativeTime } from "@/lib/utils";

export const dynamic = "force-dynamic";

function formatLatency(ms: number): string {
  if (ms > 1000) return `${(ms / 1000).toFixed(1)}s`;
  return `${Math.round(ms)}ms`;
}

export default async function DashboardPage() {
  const org = await getCurrentOrg();
  const [metrics, runs] = await Promise.all([
    dashboardMetrics(org.id),
    recentRuns(org.id, 8),
  ]);

  const handled = metrics.resolved + metrics.escalated;

  return (
    <div>
      <PageHeader
        title="Dashboard"
        description={`Overview for ${org.name}`}
        action={<RunAllButton />}
      />

      <div className="grid grid-cols-2 gap-4 lg:grid-cols-3">
        <Stat
          label="Resolution rate"
          value={pct(metrics.resolutionRate)}
          sub="of handled tickets auto-resolved"
        />
        <Stat
          label="Escalation rate"
          value={pct(metrics.escalationRate)}
          sub="handed to a human"
        />
        <Stat
          label="Tickets handled"
          value={handled}
          sub={`of ${metrics.total} total`}
        />
        <Stat
          label="Avg cost / run"
          value={formatUsd(metrics.avgCostPerRun)}
          sub={`${metrics.runCount} runs`}
        />
        <Stat
          label="Total spend"
          value={formatUsd(metrics.totalCost)}
          sub={`${metrics.totalTokens.toLocaleString()} tokens`}
        />
        <Stat
          label="Avg latency"
          value={formatLatency(metrics.avgLatencyMs)}
          sub="per run"
        />
      </div>

      <Card className="mt-8">
        <CardHeader className="flex items-center justify-between">
          <CardTitle>Recent runs</CardTitle>
        </CardHeader>
        <CardContent className="px-0">
          {runs.length === 0 ? (
            <div className="px-5 py-8 text-center text-sm text-muted">
              No agent runs yet. Run the agent on an open ticket to get started.
            </div>
          ) : (
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-border text-left text-xs uppercase tracking-wide text-muted">
                  <th className="px-5 py-2 font-medium">Subject</th>
                  <th className="px-5 py-2 font-medium">Status</th>
                  <th className="px-5 py-2 font-medium">Confidence</th>
                  <th className="px-5 py-2 font-medium">Cost</th>
                  <th className="px-5 py-2 text-right font-medium">When</th>
                </tr>
              </thead>
              <tbody>
                {runs.map((run) => (
                  <tr
                    key={run.id}
                    className="border-b border-border/50 last:border-0 hover:bg-surface-2"
                  >
                    <td className="px-5 py-3">
                      <Link
                        href={`/dashboard/tickets/${run.ticketId}`}
                        className="text-fg hover:text-brand"
                      >
                        {run.subject}
                      </Link>
                    </td>
                    <td className="px-5 py-3">
                      <Badge tone={statusTone(run.status)}>{run.status}</Badge>
                    </td>
                    <td className={cn("px-5 py-3 text-muted")}>
                      {run.confidence != null ? pct(run.confidence) : "—"}
                    </td>
                    <td className="px-5 py-3 text-muted">
                      {formatUsd(run.costUsd)}
                    </td>
                    <td className="px-5 py-3 text-right text-muted">
                      {relativeTime(run.createdAt)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
