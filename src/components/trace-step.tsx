"use client";

import { useState } from "react";
import { ChevronRight } from "lucide-react";
import { cn, formatUsd } from "@/lib/utils";

const TYPE_COLORS: Record<string, string> = {
  retrieve: "bg-brand",
  draft: "bg-success",
  critique: "bg-warning",
  consensus: "bg-brand",
  decide: "bg-fg",
};

export interface TraceStepData {
  idx: number;
  type: string;
  label: string;
  model: string | null;
  output: unknown;
  inputTokens: number;
  outputTokens: number;
  costUsd: number;
  latencyMs: number;
}

export function TraceStep({ step }: { step: TraceStepData }) {
  const [open, setOpen] = useState(false);
  const tokens = step.inputTokens + step.outputTokens;

  return (
    <div className="border-b border-border/50 last:border-0">
      <button
        onClick={() => setOpen((o) => !o)}
        className="flex w-full items-center gap-3 px-4 py-3 text-left transition-colors hover:bg-surface-2"
      >
        <ChevronRight
          className={cn(
            "h-4 w-4 shrink-0 text-muted transition-transform",
            open && "rotate-90",
          )}
        />
        <span
          className={cn(
            "h-2 w-2 shrink-0 rounded-full",
            TYPE_COLORS[step.type] ?? "bg-muted",
          )}
        />
        <span className="w-5 shrink-0 text-xs tabular-nums text-muted">
          {step.idx}
        </span>
        <div className="min-w-0 flex-1">
          <div className="truncate text-sm font-medium text-fg">
            {step.label}
          </div>
          <div className="text-xs text-muted">
            <span className="capitalize">{step.type}</span>
            {step.model ? ` · ${step.model}` : ""}
          </div>
        </div>
        <div className="shrink-0 text-right text-xs text-muted">
          <div>
            {tokens.toLocaleString()} tok · {formatUsd(step.costUsd)}
          </div>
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
