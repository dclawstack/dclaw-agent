"use client";

import { useState, useTransition } from "react";
import { Loader2, Play } from "lucide-react";
import { Button } from "@/components/ui/button";
import { runAgentOnAllOpen } from "@/app/actions";

export function RunAllButton() {
  const [pending, startTransition] = useTransition();
  const [result, setResult] = useState<{
    resolved: number;
    escalated: number;
    total: number;
  } | null>(null);

  function handleClick() {
    setResult(null);
    startTransition(async () => {
      const r = await runAgentOnAllOpen();
      setResult(r);
    });
  }

  return (
    <div className="flex items-center gap-3">
      {result ? (
        <span className="text-xs text-muted">
          {result.total === 0
            ? "No open tickets"
            : `${result.resolved} resolved · ${result.escalated} escalated`}
        </span>
      ) : null}
      <Button onClick={handleClick} disabled={pending}>
        {pending ? (
          <Loader2 className="h-4 w-4 animate-spin" />
        ) : (
          <Play className="h-4 w-4" />
        )}
        {pending ? "Running…" : "Run agent on all open tickets"}
      </Button>
    </div>
  );
}
