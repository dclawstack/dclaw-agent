import type { NodeType } from "@/lib/builder/types";

/** Sensible default `data` for a freshly-added node of each type. */
export function defaultData(type: NodeType): Record<string, unknown> {
  switch (type) {
    case "input":
      return { fields: [{ name: "query" }] };
    case "llm":
      return { prompt: "{{query}}", tier: "cheap", outputVar: "answer" };
    case "tool":
      return { tool: "calculator", args: { expression: "1 + 1" }, outputVar: "result" };
    case "condition":
      return { left: "{{answer}}", op: "contains", right: "" };
    case "memory":
      return { op: "set", key: "key", var: "answer" };
    case "output":
      return { template: "{{answer}}" };
  }
}

/** One-line summary of a node's data shown on the canvas. */
export function summarize(type: NodeType, data: Record<string, unknown>): string {
  switch (type) {
    case "input": {
      const fields = (data.fields as { name: string }[] | undefined) ?? [];
      return fields.length ? fields.map((f) => f.name).join(", ") : "no fields";
    }
    case "llm":
      return `${String(data.tier ?? "cheap")} → ${String(data.outputVar ?? "")}`;
    case "tool":
      return `${String(data.tool ?? "")} → ${String(data.outputVar ?? "")}`;
    case "condition":
      return `${String(data.left ?? "")} ${String(data.op ?? "")} ${String(data.right ?? "")}`;
    case "memory":
      return `${String(data.op ?? "")} ${String(data.key ?? "")} ↔ ${String(data.var ?? "")}`;
    case "output":
      return String(data.template ?? "");
  }
}
