"use client";

import { memo } from "react";
import { Handle, Position, type NodeProps } from "@xyflow/react";
import {
  ArrowDownToLine,
  Sparkles,
  Wrench,
  GitBranch,
  Database,
  ArrowUpFromLine,
  type LucideIcon,
} from "lucide-react";
import type { NodeType } from "@/lib/builder/types";
import { NODE_LABELS } from "@/lib/builder/types";
import { summarize } from "./node-defaults";
import { cn } from "@/lib/utils";

const ICONS: Record<NodeType, LucideIcon> = {
  input: ArrowDownToLine,
  llm: Sparkles,
  tool: Wrench,
  condition: GitBranch,
  memory: Database,
  output: ArrowUpFromLine,
};

const ACCENT: Record<NodeType, string> = {
  input: "text-success",
  llm: "text-brand",
  tool: "text-warning",
  condition: "text-warning",
  memory: "text-brand",
  output: "text-fg",
};

export type BuilderNodeData = {
  nodeType: NodeType;
  data: Record<string, unknown>;
};

const handleClass =
  "!h-2.5 !w-2.5 !border-border !bg-surface-2";

function BuilderNodeInner({ data, selected }: NodeProps) {
  const { nodeType, data: nodeData } = data as unknown as BuilderNodeData;
  const Icon = ICONS[nodeType];
  const isCondition = nodeType === "condition";
  const isInput = nodeType === "input";
  const isOutput = nodeType === "output";

  return (
    <div
      className={cn(
        "min-w-[170px] max-w-[240px] rounded-[var(--radius)] border bg-surface px-3 py-2 shadow-sm",
        selected ? "border-brand" : "border-border",
      )}
    >
      {!isInput ? (
        <Handle type="target" position={Position.Left} className={handleClass} />
      ) : null}

      <div className="flex items-center gap-2">
        <Icon className={cn("h-4 w-4 shrink-0", ACCENT[nodeType])} />
        <span className="text-sm font-medium text-fg">{NODE_LABELS[nodeType]}</span>
      </div>
      <div className="mt-1 truncate text-xs text-muted">
        {summarize(nodeType, nodeData)}
      </div>

      {isCondition ? (
        <>
          <Handle
            id="true"
            type="source"
            position={Position.Right}
            style={{ top: "35%" }}
            className={handleClass}
          />
          <span className="pointer-events-none absolute right-3 top-[28%] text-[10px] font-medium text-success">
            true
          </span>
          <Handle
            id="false"
            type="source"
            position={Position.Right}
            style={{ top: "70%" }}
            className={handleClass}
          />
          <span className="pointer-events-none absolute right-3 top-[63%] text-[10px] font-medium text-danger">
            false
          </span>
        </>
      ) : !isOutput ? (
        <Handle type="source" position={Position.Right} className={handleClass} />
      ) : null}
    </div>
  );
}

export const BuilderNode = memo(BuilderNodeInner);
