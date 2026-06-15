import * as React from "react";
import { cn } from "@/lib/utils";

const tones: Record<string, string> = {
  default: "bg-surface-2 text-muted border border-border",
  brand: "bg-brand/15 text-brand border border-brand/30",
  success: "bg-success/15 text-success border border-success/30",
  warning: "bg-warning/15 text-warning border border-warning/30",
  danger: "bg-danger/15 text-danger border border-danger/30",
};

export function Badge({
  tone = "default",
  className,
  ...props
}: React.HTMLAttributes<HTMLSpanElement> & { tone?: keyof typeof tones }) {
  return (
    <span
      className={cn(
        "inline-flex items-center rounded-full px-2 py-0.5 text-xs font-medium",
        tones[tone],
        className,
      )}
      {...props}
    />
  );
}

export function statusTone(status: string): keyof typeof tones {
  switch (status) {
    case "resolved":
    case "completed":
      return "success";
    case "escalated":
    case "pending":
      return "warning";
    case "failed":
      return "danger";
    case "in_progress":
    case "running":
      return "brand";
    default:
      return "default";
  }
}
