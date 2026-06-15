import Link from "next/link";
import { Check, Circle, CircleDot, ArrowLeft } from "lucide-react";
import { getDb } from "@/lib/db";
import { progressMetrics } from "@/lib/db/schema";
import { desc } from "drizzle-orm";
import { Card, CardContent, CardHeader, CardTitle, Stat } from "@/components/ui/card";
import { Badge, statusTone } from "@/components/ui/badge";
import { cn } from "@/lib/utils";

export const dynamic = "force-dynamic";

function StatusLabel({ status }: { status: string }) {
  const label =
    status === "in_progress" ? "in progress" : status.replace("_", " ");
  return <Badge tone={statusTone(status)}>{label}</Badge>;
}

function TaskIcon({ status }: { status: string }) {
  if (status === "completed")
    return <Check className="h-4 w-4 text-success" />;
  if (status === "in_progress")
    return <CircleDot className="h-4 w-4 text-brand" />;
  return <Circle className="h-4 w-4 text-muted" />;
}

export default async function BuildPage() {
  const db = getDb();

  const milestones = await db.query.roadmapMilestones.findMany({
    with: { tasks: true },
    orderBy: (m, { asc }) => asc(m.order),
  });

  const allMetrics = await db
    .select()
    .from(progressMetrics)
    .orderBy(desc(progressMetrics.recordedAt));

  // latest per key
  const latestMetrics = Array.from(
    allMetrics
      .reduce((map, m) => {
        if (!map.has(m.key)) map.set(m.key, m);
        return map;
      }, new Map<string, (typeof allMetrics)[number]>())
      .values(),
  );

  return (
    <main className="mx-auto max-w-5xl px-6 py-14">
      <Link
        href="/dashboard"
        className="mb-6 inline-flex items-center gap-1.5 text-sm text-muted hover:text-fg"
      >
        <ArrowLeft className="h-4 w-4" />
        Console
      </Link>

      <h1 className="text-2xl font-semibold tracking-tight text-fg">
        Build progress
      </h1>
      <p className="mt-2 max-w-2xl text-sm text-muted">
        Roadmap and metrics rendered live from Postgres — proof the build state
        is real, not a static slide.
      </p>

      {latestMetrics.length > 0 ? (
        <div className="mt-8 grid grid-cols-2 gap-4 md:grid-cols-4">
          {latestMetrics.map((m) => (
            <Stat
              key={m.id}
              label={m.label}
              value={`${m.value}${m.unit ?? ""}`}
              sub={
                m.target != null
                  ? `target ${m.target}${m.unit ?? ""}`
                  : undefined
              }
            />
          ))}
        </div>
      ) : null}

      <div className="mt-10 space-y-5">
        {milestones.length === 0 ? (
          <Card>
            <CardContent className="py-10 text-center text-sm text-muted">
              No roadmap milestones recorded yet.
            </CardContent>
          </Card>
        ) : (
          milestones.map((m) => (
            <Card key={m.id}>
              <CardHeader className="flex items-start justify-between gap-4">
                <div>
                  <CardTitle className="text-base">{m.title}</CardTitle>
                  {m.description ? (
                    <p className="mt-1 text-sm text-muted">{m.description}</p>
                  ) : null}
                </div>
                <StatusLabel status={m.status} />
              </CardHeader>
              <CardContent>
                {m.tasks.length === 0 ? (
                  <p className="text-sm text-muted">No tasks.</p>
                ) : (
                  <ul className="space-y-2">
                    {[...m.tasks]
                      .sort((a, b) => a.order - b.order)
                      .map((t) => (
                        <li key={t.id} className="flex items-center gap-2.5">
                          <TaskIcon status={t.status} />
                          <span
                            className={cn(
                              "text-sm",
                              t.status === "completed"
                                ? "text-muted line-through"
                                : "text-fg",
                            )}
                          >
                            {t.title}
                          </span>
                        </li>
                      ))}
                  </ul>
                )}
              </CardContent>
            </Card>
          ))
        )}
      </div>
    </main>
  );
}
