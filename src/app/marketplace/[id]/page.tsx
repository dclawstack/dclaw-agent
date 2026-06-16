import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, Download, MessageSquare } from "lucide-react";
import { getPublicAgent } from "@/lib/builder/queries";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { relativeTime } from "@/lib/utils";
import { Stars, avgRating } from "@/components/marketplace/stars";
import { InstallButton } from "@/components/marketplace/install-button";
import { RateForm } from "@/components/marketplace/rate-form";

export const dynamic = "force-dynamic";

export default async function PublicAgentPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const data = await getPublicAgent(id);
  if (!data) notFound();
  const { agent, reviews } = data;
  const avg = avgRating(agent.ratingSum, agent.ratingCount);

  return (
    <div className="mx-auto max-w-4xl px-8 py-10 space-y-8">
      <Link
        href="/marketplace"
        className="inline-flex items-center gap-1.5 text-sm text-muted hover:text-fg"
      >
        <ArrowLeft className="h-4 w-4" />
        Back to marketplace
      </Link>

      <header className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
        <div className="space-y-3">
          <div className="flex items-center gap-3">
            <h1 className="text-2xl font-semibold text-fg">{agent.name}</h1>
            <Badge tone="brand" className="capitalize">
              {agent.category}
            </Badge>
          </div>
          <p className="max-w-2xl text-sm text-muted">
            {agent.description || "No description provided."}
          </p>
          <div className="flex flex-wrap items-center gap-5">
            <Stars value={avg} count={agent.ratingCount} size={16} />
            <span className="inline-flex items-center gap-1.5 text-sm text-muted">
              <Download className="h-4 w-4" />
              {agent.installCount} install{agent.installCount === 1 ? "" : "s"}
            </span>
          </div>
        </div>
        <InstallButton agentId={agent.id} size="lg" />
      </header>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle>Write a review</CardTitle>
          </CardHeader>
          <CardContent>
            <RateForm agentId={agent.id} />
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <MessageSquare className="h-4 w-4 text-muted" />
              Reviews ({agent.ratingCount})
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            {reviews.length === 0 ? (
              <p className="text-sm text-muted">
                No reviews yet. Be the first to rate this agent.
              </p>
            ) : (
              reviews.map((r, i) => (
                <div
                  key={i}
                  className="border-b border-border pb-4 last:border-0 last:pb-0"
                >
                  <div className="flex items-center justify-between">
                    <Stars value={r.stars} size={13} />
                    <span className="text-xs text-muted">
                      {relativeTime(r.createdAt)}
                    </span>
                  </div>
                  {r.review ? (
                    <p className="mt-2 text-sm text-fg">{r.review}</p>
                  ) : null}
                </div>
              ))
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
