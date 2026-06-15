"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { Loader2, Send } from "lucide-react";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { sendEscalation } from "@/app/actions";
import { relativeTime } from "@/lib/utils";

export interface EscalationItem {
  id: string;
  reason: string;
  draftReply: string | null;
  createdAt: Date | string;
  ticketId: string;
  subject: string;
  body: string;
  customerName: string | null;
}

export function EscalationCard({ escalation }: { escalation: EscalationItem }) {
  const [reply, setReply] = useState(escalation.draftReply ?? "");
  const [sent, setSent] = useState(false);
  const [pending, startTransition] = useTransition();

  function handleSend() {
    startTransition(async () => {
      await sendEscalation(escalation.id, reply);
      setSent(true);
    });
  }

  return (
    <Card>
      <CardHeader className="flex items-start justify-between gap-4">
        <div className="min-w-0">
          <Link
            href={`/dashboard/tickets/${escalation.ticketId}`}
            className="font-semibold text-fg hover:text-brand"
          >
            {escalation.subject}
          </Link>
          <div className="mt-1 text-xs text-muted">
            {escalation.customerName ?? "Unknown customer"} ·{" "}
            {relativeTime(escalation.createdAt)}
          </div>
        </div>
        <Badge tone="warning" className="shrink-0">
          {escalation.reason}
        </Badge>
      </CardHeader>
      <CardContent className="space-y-4">
        <p className="whitespace-pre-wrap rounded-[var(--radius)] bg-surface-2 px-3.5 py-2.5 text-sm text-fg">
          {escalation.body}
        </p>

        <div>
          <label className="mb-1.5 block text-xs uppercase tracking-wide text-muted">
            Agent draft (edit before sending)
          </label>
          <textarea
            value={reply}
            onChange={(e) => setReply(e.target.value)}
            disabled={pending || sent}
            rows={5}
            className="w-full resize-y rounded-[var(--radius)] border border-border bg-bg px-3 py-2 text-sm text-fg outline-none placeholder:text-muted focus:border-brand/50 focus:ring-2 focus:ring-brand/30 disabled:opacity-60"
            placeholder="Write the final reply…"
          />
        </div>

        <div className="flex items-center justify-end gap-3">
          {sent ? (
            <span className="text-xs text-success">Reply sent · resolved</span>
          ) : null}
          <Button
            onClick={handleSend}
            disabled={pending || sent || !reply.trim()}
            size="sm"
          >
            {pending ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <Send className="h-4 w-4" />
            )}
            {sent ? "Sent" : "Send reply"}
          </Button>
        </div>
      </CardContent>
    </Card>
  );
}
