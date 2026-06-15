import { Inbox } from "lucide-react";
import { getCurrentOrg } from "@/lib/auth";
import { listEscalations } from "@/lib/queries";
import { Card, CardContent } from "@/components/ui/card";
import { PageHeader } from "@/components/page-header";
import { EscalationCard } from "@/components/escalation-card";

export const dynamic = "force-dynamic";

export default async function EscalationsPage() {
  const org = await getCurrentOrg();
  const escalations = await listEscalations(org.id);

  return (
    <div>
      <PageHeader
        title="Escalations"
        description="Tickets the agent handed off for human review. Edit the draft and send."
      />

      {escalations.length === 0 ? (
        <Card>
          <CardContent className="flex flex-col items-center gap-2 py-16 text-center">
            <Inbox className="h-8 w-8 text-muted" />
            <p className="text-sm font-medium text-fg">All clear</p>
            <p className="text-sm text-muted">
              No pending escalations. The agent is handling everything within
              your confidence threshold.
            </p>
          </CardContent>
        </Card>
      ) : (
        <div className="grid gap-5">
          {escalations.map((e) => (
            <EscalationCard
              key={e.id}
              escalation={{
                id: e.id,
                reason: e.reason,
                draftReply: e.draftReply,
                createdAt: e.createdAt,
                ticketId: e.ticketId,
                subject: e.subject,
                body: e.body,
                customerName: e.customerName,
              }}
            />
          ))}
        </div>
      )}
    </div>
  );
}
