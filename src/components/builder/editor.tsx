"use client";

import "@xyflow/react/dist/style.css";
import { useCallback, useMemo, useRef, useState, useTransition } from "react";
import {
  ReactFlow,
  ReactFlowProvider,
  Background,
  Controls,
  addEdge,
  useNodesState,
  useEdgesState,
  type Node,
  type Edge,
  type Connection,
  type NodeTypes,
  type OnConnect,
} from "@xyflow/react";
import Link from "next/link";
import { Loader2, Play, Save, Globe, Lock } from "lucide-react";
import type { AgentGraph, BuilderNode, NodeType } from "@/lib/builder/types";
import { NODE_LABELS } from "@/lib/builder/types";
import {
  saveGraph,
  updateAgentMeta,
  setAgentVisibility,
  runBuilderAgent,
} from "@/app/builder-actions";
import { Button } from "@/components/ui/button";
import { Badge, statusTone } from "@/components/ui/badge";
import { formatUsd } from "@/lib/utils";
import { BuilderNode as BuilderNodeComponent, type BuilderNodeData } from "./nodes";
import { NodeConfig } from "./node-config";
import { defaultData } from "./node-defaults";

const PALETTE: NodeType[] = ["input", "llm", "tool", "condition", "memory", "output"];

type RFNode = Node<BuilderNodeData & Record<string, unknown>>;

function toRFNodes(graph: AgentGraph): RFNode[] {
  return graph.nodes.map((n) => ({
    id: n.id,
    type: "builder",
    position: n.position,
    data: { nodeType: n.type, data: n.data },
  }));
}

function toRFEdges(graph: AgentGraph): Edge[] {
  return graph.edges.map((e) => ({
    id: e.id,
    source: e.source,
    target: e.target,
    sourceHandle: e.sourceHandle ?? undefined,
    label: e.sourceHandle ?? undefined,
  }));
}

function EditorInner({
  agent,
}: {
  agent: { id: string; name: string; graph: AgentGraph; status: string };
}) {
  const [nodes, setNodes, onNodesChange] = useNodesState<RFNode>(toRFNodes(agent.graph));
  const [edges, setEdges, onEdgesChange] = useEdgesState<Edge>(toRFEdges(agent.graph));
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [name, setName] = useState(agent.name);
  const [published, setPublished] = useState(agent.status === "published");

  const [saving, startSave] = useTransition();
  const [visPending, startVis] = useTransition();
  const [running, startRun] = useTransition();
  const [savedAt, setSavedAt] = useState<string | null>(null);
  const [runResult, setRunResult] = useState<{
    executionId: string;
    status: string;
    output: unknown;
    costUsd: number;
    error?: string;
  } | null>(null);
  const [runInput, setRunInput] = useState<Record<string, string>>({});

  const idCounter = useRef(0);

  const nodeTypes: NodeTypes = useMemo(
    () => ({ builder: BuilderNodeComponent }),
    [],
  );

  const onConnect: OnConnect = useCallback(
    (conn: Connection) =>
      setEdges((eds) =>
        addEdge(
          {
            ...conn,
            id: `e-${conn.source}-${conn.target}-${conn.sourceHandle ?? "out"}-${Date.now()}`,
            label: conn.sourceHandle ?? undefined,
          },
          eds,
        ),
      ),
    [setEdges],
  );

  const addNode = useCallback(
    (type: NodeType) => {
      idCounter.current += 1;
      const id = `${type}-${Date.now()}-${idCounter.current}`;
      const offset = nodes.length * 24;
      setNodes((nds) => [
        ...nds,
        {
          id,
          type: "builder",
          position: { x: 120 + offset, y: 80 + offset },
          data: { nodeType: type, data: defaultData(type) },
        },
      ]);
    },
    [nodes.length, setNodes],
  );

  const selected = nodes.find((n) => n.id === selectedId) ?? null;

  const patchSelected = useCallback(
    (patch: Record<string, unknown>) => {
      if (!selectedId) return;
      setNodes((nds) =>
        nds.map((n) =>
          n.id === selectedId
            ? {
                ...n,
                data: { ...n.data, data: { ...(n.data.data as object), ...patch } },
              }
            : n,
        ),
      );
    },
    [selectedId, setNodes],
  );

  const deleteSelected = useCallback(() => {
    if (!selectedId) return;
    setNodes((nds) => nds.filter((n) => n.id !== selectedId));
    setEdges((eds) => eds.filter((e) => e.source !== selectedId && e.target !== selectedId));
    setSelectedId(null);
  }, [selectedId, setNodes, setEdges]);

  const serialize = useCallback((): AgentGraph => {
    const outNodes: BuilderNode[] = nodes.map((n) => ({
      id: n.id,
      type: (n.data as BuilderNodeData).nodeType,
      position: { x: Math.round(n.position.x), y: Math.round(n.position.y) },
      data: (n.data as BuilderNodeData).data,
    }));
    return {
      nodes: outNodes,
      edges: edges.map((e) => ({
        id: e.id,
        source: e.source,
        target: e.target,
        sourceHandle: e.sourceHandle ?? null,
      })),
    };
  }, [nodes, edges]);

  const doSave = () => {
    startSave(async () => {
      await saveGraph(agent.id, serialize());
      await updateAgentMeta(agent.id, { name });
      setSavedAt(new Date().toLocaleTimeString());
    });
  };

  const toggleVisibility = () => {
    startVis(async () => {
      await setAgentVisibility(agent.id, !published);
      setPublished((p) => !p);
    });
  };

  // Discover input fields across all input nodes for the run panel.
  const inputFields = useMemo(() => {
    const names = new Set<string>();
    for (const n of nodes) {
      const d = n.data as BuilderNodeData;
      if (d.nodeType === "input") {
        const fields = (d.data.fields as { name: string }[] | undefined) ?? [];
        fields.forEach((f) => f.name && names.add(f.name));
      }
    }
    return [...names];
  }, [nodes]);

  const doRun = () => {
    startRun(async () => {
      const res = await runBuilderAgent(agent.id, runInput);
      setRunResult(res);
    });
  };

  return (
    <div className="flex h-full flex-col">
      {/* top bar */}
      <div className="flex items-center gap-3 border-b border-border bg-surface px-4 py-2.5">
        <Link href="/builder" className="text-sm text-muted hover:text-fg">
          ← Agents
        </Link>
        <input
          value={name}
          onChange={(e) => setName(e.target.value)}
          className="min-w-0 flex-1 rounded-[var(--radius)] border border-transparent bg-transparent px-2 py-1 text-sm font-semibold text-fg outline-none hover:border-border focus:border-brand"
        />
        <Badge tone={statusTone(published ? "published" : "draft")}>
          {published ? "published" : "draft"}
        </Badge>
        {savedAt ? <span className="text-xs text-muted">saved {savedAt}</span> : null}
        <Button variant="outline" size="sm" onClick={toggleVisibility} disabled={visPending}>
          {visPending ? (
            <Loader2 className="h-4 w-4 animate-spin" />
          ) : published ? (
            <Lock className="h-4 w-4" />
          ) : (
            <Globe className="h-4 w-4" />
          )}
          {published ? "Unpublish" : "Publish"}
        </Button>
        <Button size="sm" onClick={doSave} disabled={saving}>
          {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
          Save
        </Button>
      </div>

      <div className="flex min-h-0 flex-1">
        {/* palette */}
        <div className="w-44 shrink-0 space-y-2 overflow-y-auto border-r border-border bg-surface p-3">
          <div className="text-xs font-medium uppercase tracking-wide text-muted">Add node</div>
          {PALETTE.map((t) => (
            <Button
              key={t}
              variant="subtle"
              size="sm"
              className="w-full justify-start"
              onClick={() => addNode(t)}
            >
              {NODE_LABELS[t]}
            </Button>
          ))}

          <div className="!mt-6 space-y-2">
            <div className="text-xs font-medium uppercase tracking-wide text-muted">Run</div>
            {inputFields.length === 0 ? (
              <p className="text-xs text-muted">Add an input node with fields.</p>
            ) : (
              inputFields.map((f) => (
                <input
                  key={f}
                  placeholder={f}
                  value={runInput[f] ?? ""}
                  onChange={(e) => setRunInput((s) => ({ ...s, [f]: e.target.value }))}
                  className="w-full rounded-[var(--radius)] border border-border bg-surface-2 px-2 py-1.5 text-sm text-fg outline-none focus:border-brand"
                />
              ))
            )}
            <Button size="sm" className="w-full" onClick={doRun} disabled={running}>
              {running ? <Loader2 className="h-4 w-4 animate-spin" /> : <Play className="h-4 w-4" />}
              Run
            </Button>
            {runResult ? (
              <div className="space-y-1 rounded-[var(--radius)] border border-border bg-surface-2 p-2 text-xs">
                <div className="flex items-center justify-between">
                  <Badge tone={statusTone(runResult.status)}>{runResult.status}</Badge>
                  <span className="text-muted">{formatUsd(runResult.costUsd)}</span>
                </div>
                {runResult.error ? (
                  <div className="text-danger">{runResult.error}</div>
                ) : (
                  <pre className="max-h-40 overflow-auto whitespace-pre-wrap break-words text-muted">
                    {typeof runResult.output === "string"
                      ? runResult.output
                      : JSON.stringify(runResult.output, null, 2)}
                  </pre>
                )}
                <Link
                  href={`/builder/${agent.id}?trace=${runResult.executionId}`}
                  className="text-brand hover:underline"
                >
                  View trace →
                </Link>
              </div>
            ) : null}
          </div>
        </div>

        {/* canvas */}
        <div className="min-w-0 flex-1 bg-surface">
          <ReactFlow
            nodes={nodes}
            edges={edges}
            onNodesChange={onNodesChange}
            onEdgesChange={onEdgesChange}
            onConnect={onConnect}
            nodeTypes={nodeTypes}
            onNodeClick={(_, n) => setSelectedId(n.id)}
            onPaneClick={() => setSelectedId(null)}
            fitView
            deleteKeyCode={["Backspace", "Delete"]}
            proOptions={{ hideAttribution: true }}
          >
            <Background />
            <Controls />
          </ReactFlow>
        </div>

        {/* config panel */}
        {selected ? (
          <div className="w-72 shrink-0 border-l border-border bg-surface">
            <NodeConfig
              nodeType={(selected.data as BuilderNodeData).nodeType}
              data={(selected.data as BuilderNodeData).data}
              onChange={patchSelected}
              onDelete={deleteSelected}
              onClose={() => setSelectedId(null)}
            />
          </div>
        ) : null}
      </div>
    </div>
  );
}

export function Editor(props: {
  agent: { id: string; name: string; graph: AgentGraph; status: string };
}) {
  return (
    <ReactFlowProvider>
      <EditorInner {...props} />
    </ReactFlowProvider>
  );
}
