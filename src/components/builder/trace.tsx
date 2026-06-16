"use client";

import { useState } from "react";
import { ChevronRight } from "lucide-react";
import { cn, formatUsd } from "@/lib/utils";

export interface TraceStep {
  idx: number;
  nodeId: string;
  nodeType: string;
  label: string;
  model: string | null;
  output: unknown;
  costUsd: number;
  latencyMs: number;
}

function StepRow({ step }: { step: TraceStep }) {
  const [open, setOpen] = useState(false);
  return (
    <div className="border-b border-border/50 last:border-0">
      <button
        onClick={() => setOpen((o) => !o)}
        className="flex w-full items-center gap-3 px-4 py-3 text-left transition-colors hover:bg-surface-2"
      >
        <ChevronRight
          className={cn("h-4 w-4 shrink-0 text-muted transition-transform", open && "rotate-90")}
        />
        <span className="w-5 shrink-0 text-xs tabular-nums text-muted">{step.idx}</span>
        <div className="min-w-0 flex-1">
          <div className="truncate text-sm font-medium text-fg">{step.label}</div>
          <div className="text-xs text-muted">
            <span className="capitalize">{step.nodeType}</span>
            {step.model ? ` · ${step.model}` : ""}
          </div>
        </div>
        <div className="shrink-0 text-right text-xs text-muted">
          <div>{formatUsd(step.costUsd)}</div>
          <div>{step.latencyMs}ms</div>
        </div>
      </button>
      {open ? (
        <pre className="overflow-x-auto bg-bg px-4 py-3 text-xs leading-relaxed text-muted">
          {JSON.stringify(step.output, null, 2)}
        </pre>
      ) : null}
    </div>
  );
}

export function Trace({ steps }: { steps: TraceStep[] }) {
  if (!steps.length) {
    return <div className="px-4 py-6 text-center text-sm text-muted">No steps recorded.</div>;
  }
  return (
    <div>
      {steps.map((s) => (
        <StepRow key={s.idx} step={s} />
      ))}
    </div>
  );
}
