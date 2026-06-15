import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { getTicketWithDetail } from "@/lib/queries";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge, statusTone } from "@/components/ui/badge";
import { RunAgentButton } from "@/components/run-agent-button";
import { TraceStep } from "@/components/trace-step";
import { cn, formatUsd, pct, relativeTime } from "@/lib/utils";

export const dynamic = "force-dynamic";

export default async function TicketDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const detail = await getTicketWithDetail(id);
  if (!detail) notFound();

  const { ticket, messages, runs } = detail;
  const latestRun = runs[0];
  const tokens = latestRun
    ? latestRun.steps.reduce((n, s) => n + s.inputTokens + s.outputTokens, 0)
    : 0;

  return (
    <div>
      <Link
        href="/dashboard/tickets"
        className="mb-6 inline-flex items-center gap-1.5 text-sm text-muted hover:text-fg"
      >
        <ArrowLeft className="h-4 w-4" />
        Inbox
      </Link>

      <div className="mb-8 flex items-start justify-between gap-4">
        <div>
          <h1 className="text-xl font-semibold tracking-tight text-fg">
            {ticket.subject}
          </h1>
          <div className="mt-2 flex flex-wrap items-center gap-2 text-sm text-muted">
            <Badge tone={statusTone(ticket.status)}>{ticket.status}</Badge>
            <span>·</span>
            <span>{ticket.customerName ?? "Unknown customer"}</span>
            <span>·</span>
            <span className="capitalize">{ticket.channel}</span>
            <span>·</span>
            <span>{relativeTime(ticket.createdAt)}</span>
          </div>
        </div>
        <RunAgentButton ticketId={ticket.id} />
      </div>

      <div className="grid gap-6 lg:grid-cols-5">
        {/* Thread */}
        <div className="lg:col-span-3">
          <Card>
            <CardHeader>
              <CardTitle>Conversation</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              {messages.length === 0 ? (
                <p className="text-sm text-muted">No messages on this ticket.</p>
              ) : (
                messages.map((m) => {
                  const isAgent = m.role === "agent";
                  return (
                    <div
                      key={m.id}
                      className={cn(
                        "flex flex-col",
                        isAgent ? "items-end" : "items-start",
                      )}
                    >
                      <div
                        className={cn(
                          "max-w-[85%] rounded-[var(--radius)] px-3.5 py-2.5 text-sm",
                          isAgent
                            ? "bg-brand/15 text-fg"
                            : "bg-surface-2 text-fg",
                        )}
                      >
                        <div className="whitespace-pre-wrap">{m.body}</div>
                      </div>
                      <div className="mt-1 px-1 text-xs capitalize text-muted">
                        {m.role} · {relativeTime(m.createdAt)}
                      </div>
                    </div>
                  );
                })
              )}
            </CardContent>
          </Card>
        </div>

        {/* Trace */}
        <div className="lg:col-span-2">
          <Card>
            <CardHeader className="flex items-center justify-between">
              <CardTitle>Latest run trace</CardTitle>
              {latestRun ? (
                <Badge tone={statusTone(latestRun.status)}>
                  {latestRun.status}
                </Badge>
              ) : null}
            </CardHeader>
            <CardContent className="px-0 pt-0">
              {!latestRun ? (
                <p className="px-5 py-4 text-sm text-muted">
                  No agent run yet. Use “Run agent” to generate a traced
                  resolution.
                </p>
              ) : (
                <>
                  <div className="grid grid-cols-2 gap-px border-y border-border bg-border text-xs">
                    <SummaryCell
                      label="Confidence"
                      value={
                        latestRun.confidence != null
                          ? pct(latestRun.confidence)
                          : "—"
                      }
                    />
                    <SummaryCell
                      label="Total cost"
                      value={formatUsd(latestRun.costUsd)}
                    />
                    <SummaryCell
                      label="Tokens"
                      value={tokens.toLocaleString()}
                    />
                    <SummaryCell
                      label="Latency"
                      value={`${latestRun.latencyMs}ms`}
                    />
                  </div>
                  <div>
                    {latestRun.steps.map((step) => (
                      <TraceStep key={step.id} step={step} />
                    ))}
                  </div>
                </>
              )}
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}

function SummaryCell({ label, value }: { label: string; value: string }) {
  return (
    <div className="bg-surface px-4 py-2.5">
      <div className="text-[10px] uppercase tracking-wide text-muted">
        {label}
      </div>
      <div className="mt-0.5 text-sm font-medium text-fg">{value}</div>
    </div>
  );
}
