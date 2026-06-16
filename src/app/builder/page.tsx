import Link from "next/link";
import { getCurrentOrg } from "@/lib/auth";
import { listAgents, platformStats } from "@/lib/builder/queries";
import { Card, CardContent, Stat } from "@/components/ui/card";
import { Badge, statusTone } from "@/components/ui/badge";
import { PageHeader } from "@/components/page-header";
import { NewAgentButton } from "@/components/builder/new-agent-button";
import { formatUsd, relativeTime } from "@/lib/utils";

export const dynamic = "force-dynamic";

export default async function BuilderPage() {
  const org = await getCurrentOrg();
  const [agents, stats] = await Promise.all([listAgents(org.id), platformStats(org.id)]);

  return (
    <div className="mx-auto max-w-6xl px-8 py-10">
      <PageHeader
        title="Agent builder"
        description="Design, run, and publish visual agents."
        action={<NewAgentButton />}
      />

      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <Stat label="Agents" value={stats.agents} />
        <Stat label="Published" value={stats.published} />
        <Stat label="Runs" value={stats.runs} />
        <Stat label="Total cost" value={formatUsd(stats.cost)} />
      </div>

      <div className="mt-8 space-y-3">
        {agents.length === 0 ? (
          <Card>
            <CardContent className="py-10 text-center text-sm text-muted">
              No agents yet. Create your first one to get started.
            </CardContent>
          </Card>
        ) : (
          agents.map((a) => (
            <Link key={a.id} href={`/builder/${a.id}`} className="block">
              <Card className="p-4 transition-colors hover:bg-surface-2">
                <div className="flex items-start justify-between gap-4">
                  <div className="min-w-0">
                    <div className="truncate text-sm font-semibold text-fg">{a.name}</div>
                    <div className="mt-0.5 truncate text-xs text-muted">
                      {a.description || "No description"}
                    </div>
                  </div>
                  <div className="flex shrink-0 items-center gap-3">
                    <Badge tone={statusTone(a.status)}>{a.status}</Badge>
                    <span className="text-xs text-muted">{relativeTime(a.updatedAt)}</span>
                  </div>
                </div>
              </Card>
            </Link>
          ))
        )}
      </div>
    </div>
  );
}
