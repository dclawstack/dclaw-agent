import Link from "next/link";
import { getCurrentOrg } from "@/lib/auth";
import { listTickets } from "@/lib/queries";
import { Card, CardContent } from "@/components/ui/card";
import { Badge, statusTone } from "@/components/ui/badge";
import { PageHeader } from "@/components/page-header";
import { cn, relativeTime } from "@/lib/utils";

export const dynamic = "force-dynamic";

const TABS = [
  { key: "", label: "All" },
  { key: "open", label: "Open" },
  { key: "resolved", label: "Resolved" },
  { key: "escalated", label: "Escalated" },
] as const;

export default async function TicketsPage({
  searchParams,
}: {
  searchParams: Promise<{ status?: string }>;
}) {
  const { status } = await searchParams;
  const org = await getCurrentOrg();
  const tickets = await listTickets(org.id, status || undefined);

  return (
    <div>
      <PageHeader
        title="Inbox"
        description="Every incoming support ticket and where the agent left it."
      />

      <div className="mb-5 flex gap-1">
        {TABS.map((tab) => {
          const active = (status || "") === tab.key;
          return (
            <Link
              key={tab.key}
              href={tab.key ? `/dashboard/tickets?status=${tab.key}` : "/dashboard/tickets"}
              className={cn(
                "rounded-[var(--radius)] px-3 py-1.5 text-sm font-medium transition-colors",
                active
                  ? "bg-surface-2 text-fg"
                  : "text-muted hover:bg-surface-2 hover:text-fg",
              )}
            >
              {tab.label}
            </Link>
          );
        })}
      </div>

      <Card>
        <CardContent className="px-0 pt-0">
          {tickets.length === 0 ? (
            <div className="px-5 py-10 text-center text-sm text-muted">
              No tickets in this view.
            </div>
          ) : (
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-border text-left text-xs uppercase tracking-wide text-muted">
                  <th className="px-5 py-2.5 font-medium">Subject</th>
                  <th className="px-5 py-2.5 font-medium">Customer</th>
                  <th className="px-5 py-2.5 font-medium">Channel</th>
                  <th className="px-5 py-2.5 font-medium">Status</th>
                  <th className="px-5 py-2.5 font-medium">Priority</th>
                  <th className="px-5 py-2.5 text-right font-medium">Created</th>
                </tr>
              </thead>
              <tbody>
                {tickets.map((t) => (
                  <tr
                    key={t.id}
                    className="border-b border-border/50 last:border-0 hover:bg-surface-2"
                  >
                    <td className="px-5 py-3">
                      <Link
                        href={`/dashboard/tickets/${t.id}`}
                        className="font-medium text-fg hover:text-brand"
                      >
                        {t.subject}
                      </Link>
                    </td>
                    <td className="px-5 py-3 text-muted">
                      {t.customerName ?? "—"}
                    </td>
                    <td className="px-5 py-3 text-muted">{t.channel}</td>
                    <td className="px-5 py-3">
                      <Badge tone={statusTone(t.status)}>{t.status}</Badge>
                    </td>
                    <td className="px-5 py-3 text-muted capitalize">
                      {t.priority}
                    </td>
                    <td className="px-5 py-3 text-right text-muted">
                      {relativeTime(t.createdAt)}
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
