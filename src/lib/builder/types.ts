/**
 * Visual builder graph types. A builder agent is a directed graph of nodes the
 * execution engine runs from the `input` node to the `output` node, carrying a
 * variable context. Stored as JSON in builder_agents.graph.
 */
export type NodeType = "input" | "llm" | "tool" | "condition" | "memory" | "output";

export interface InputData {
  fields: { name: string; description?: string }[];
}
export interface LlmData {
  prompt: string; // supports {{var}} templating
  tier: "cheap" | "mid" | "strong" | "consensus";
  outputVar: string;
}
export interface ToolData {
  tool: "http_get" | "calculator" | "current_time";
  // arg templates, e.g. { url: "https://api/{{id}}" } or { expression: "{{a}} + 1" }
  args: Record<string, string>;
  outputVar: string;
}
export interface ConditionData {
  left: string; // "{{var}}" or literal
  op: ">" | ">=" | "<" | "<=" | "==" | "!=" | "contains";
  right: string;
}
export interface MemoryData {
  op: "set" | "get";
  key: string;
  var: string; // var to write into (get) or read from (set)
}
export interface OutputData {
  template: string; // {{var}} templating → final output
}

export type NodeData =
  | ({ kind: "input" } & InputData)
  | ({ kind: "llm" } & LlmData)
  | ({ kind: "tool" } & ToolData)
  | ({ kind: "condition" } & ConditionData)
  | ({ kind: "memory" } & MemoryData)
  | ({ kind: "output" } & OutputData);

export interface BuilderNode {
  id: string;
  type: NodeType;
  position: { x: number; y: number };
  data: Record<string, unknown>; // node-type-specific; validated at run time
}
export interface BuilderEdge {
  id: string;
  source: string;
  target: string;
  sourceHandle?: string | null; // "true" | "false" for condition branches
}
export interface AgentGraph {
  nodes: BuilderNode[];
  edges: BuilderEdge[];
}

export const NODE_LABELS: Record<NodeType, string> = {
  input: "Input",
  llm: "LLM",
  tool: "Tool",
  condition: "Condition",
  memory: "Memory",
  output: "Output",
};

/** A reasonable starter graph for a new agent: Input → LLM → Output. */
export function starterGraph(): AgentGraph {
  return {
    nodes: [
      { id: "input", type: "input", position: { x: 0, y: 120 }, data: { fields: [{ name: "query" }] } },
      {
        id: "llm",
        type: "llm",
        position: { x: 280, y: 120 },
        data: { prompt: "Answer the user concisely.\n\nUser: {{query}}", tier: "cheap", outputVar: "answer" },
      },
      { id: "output", type: "output", position: { x: 560, y: 120 }, data: { template: "{{answer}}" } },
    ],
    edges: [
      { id: "e1", source: "input", target: "llm" },
      { id: "e2", source: "llm", target: "output" },
    ],
  };
}
