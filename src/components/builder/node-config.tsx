"use client";

import { Plus, Trash2, X } from "lucide-react";
import type { NodeType } from "@/lib/builder/types";
import { NODE_LABELS } from "@/lib/builder/types";
import { TOOL_NAMES } from "@/lib/builder/tools";
import { Button } from "@/components/ui/button";

const TIERS = ["cheap", "mid", "strong", "consensus"] as const;
const OPS = [">", ">=", "<", "<=", "==", "!=", "contains"] as const;

const inputClass =
  "w-full rounded-[var(--radius)] border border-border bg-surface-2 px-2 py-1.5 text-sm text-fg outline-none focus:border-brand";
const labelClass = "text-xs font-medium uppercase tracking-wide text-muted";

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <label className="block space-y-1">
      <span className={labelClass}>{label}</span>
      {children}
    </label>
  );
}

export function NodeConfig({
  nodeType,
  data,
  onChange,
  onDelete,
  onClose,
}: {
  nodeType: NodeType;
  data: Record<string, unknown>;
  onChange: (patch: Record<string, unknown>) => void;
  onDelete: () => void;
  onClose: () => void;
}) {
  return (
    <div className="flex h-full flex-col">
      <div className="flex items-center justify-between border-b border-border px-4 py-3">
        <span className="text-sm font-semibold text-fg">
          {NODE_LABELS[nodeType]} settings
        </span>
        <button onClick={onClose} className="text-muted hover:text-fg" aria-label="Close">
          <X className="h-4 w-4" />
        </button>
      </div>

      <div className="flex-1 space-y-4 overflow-y-auto px-4 py-4">
        {nodeType === "input" ? <InputFields data={data} onChange={onChange} /> : null}
        {nodeType === "llm" ? <LlmFields data={data} onChange={onChange} /> : null}
        {nodeType === "tool" ? <ToolFields data={data} onChange={onChange} /> : null}
        {nodeType === "condition" ? <ConditionFields data={data} onChange={onChange} /> : null}
        {nodeType === "memory" ? <MemoryFields data={data} onChange={onChange} /> : null}
        {nodeType === "output" ? <OutputFields data={data} onChange={onChange} /> : null}
      </div>

      <div className="border-t border-border px-4 py-3">
        <Button variant="danger" size="sm" onClick={onDelete} className="w-full">
          <Trash2 className="h-4 w-4" /> Delete node
        </Button>
      </div>
    </div>
  );
}

function InputFields({
  data,
  onChange,
}: {
  data: Record<string, unknown>;
  onChange: (patch: Record<string, unknown>) => void;
}) {
  const fields = (data.fields as { name: string; description?: string }[] | undefined) ?? [];
  const update = (next: { name: string; description?: string }[]) => onChange({ fields: next });
  return (
    <div className="space-y-3">
      <span className={labelClass}>Input fields</span>
      {fields.map((f, i) => (
        <div key={i} className="space-y-1 rounded-[var(--radius)] border border-border p-2">
          <div className="flex gap-2">
            <input
              className={inputClass}
              placeholder="name"
              value={f.name}
              onChange={(e) => {
                const next = [...fields];
                next[i] = { ...f, name: e.target.value };
                update(next);
              }}
            />
            <button
              className="text-muted hover:text-danger"
              onClick={() => update(fields.filter((_, j) => j !== i))}
              aria-label="Remove field"
            >
              <Trash2 className="h-4 w-4" />
            </button>
          </div>
          <input
            className={inputClass}
            placeholder="description (optional)"
            value={f.description ?? ""}
            onChange={(e) => {
              const next = [...fields];
              next[i] = { ...f, description: e.target.value };
              update(next);
            }}
          />
        </div>
      ))}
      <Button
        variant="outline"
        size="sm"
        onClick={() => update([...fields, { name: "" }])}
        className="w-full"
      >
        <Plus className="h-4 w-4" /> Add field
      </Button>
    </div>
  );
}

function LlmFields({
  data,
  onChange,
}: {
  data: Record<string, unknown>;
  onChange: (patch: Record<string, unknown>) => void;
}) {
  return (
    <>
      <Field label="Prompt">
        <textarea
          className={`${inputClass} min-h-[140px] resize-y font-mono`}
          value={String(data.prompt ?? "")}
          onChange={(e) => onChange({ prompt: e.target.value })}
          placeholder="Use {{var}} to insert context variables"
        />
      </Field>
      <Field label="Model tier">
        <select
          className={inputClass}
          value={String(data.tier ?? "cheap")}
          onChange={(e) => onChange({ tier: e.target.value })}
        >
          {TIERS.map((t) => (
            <option key={t} value={t}>
              {t}
            </option>
          ))}
        </select>
      </Field>
      <Field label="Output variable">
        <input
          className={inputClass}
          value={String(data.outputVar ?? "")}
          onChange={(e) => onChange({ outputVar: e.target.value })}
        />
      </Field>
    </>
  );
}

function ToolFields({
  data,
  onChange,
}: {
  data: Record<string, unknown>;
  onChange: (patch: Record<string, unknown>) => void;
}) {
  const args = (data.args as Record<string, string> | undefined) ?? {};
  const entries = Object.entries(args);
  const setArgs = (next: Record<string, string>) => onChange({ args: next });
  return (
    <>
      <Field label="Tool">
        <select
          className={inputClass}
          value={String(data.tool ?? TOOL_NAMES[0])}
          onChange={(e) => onChange({ tool: e.target.value })}
        >
          {TOOL_NAMES.map((t) => (
            <option key={t} value={t}>
              {t}
            </option>
          ))}
        </select>
      </Field>

      <div className="space-y-2">
        <span className={labelClass}>Arguments</span>
        {entries.map(([k, v], i) => (
          <div key={i} className="flex gap-2">
            <input
              className={inputClass}
              placeholder="key"
              value={k}
              onChange={(e) => {
                const next: Record<string, string> = {};
                entries.forEach(([ek, ev], j) => {
                  next[j === i ? e.target.value : ek] = ev;
                });
                setArgs(next);
              }}
            />
            <input
              className={inputClass}
              placeholder="value (supports {{var}})"
              value={v}
              onChange={(e) => setArgs({ ...args, [k]: e.target.value })}
            />
            <button
              className="text-muted hover:text-danger"
              onClick={() => {
                const next = { ...args };
                delete next[k];
                setArgs(next);
              }}
              aria-label="Remove arg"
            >
              <Trash2 className="h-4 w-4" />
            </button>
          </div>
        ))}
        <Button
          variant="outline"
          size="sm"
          onClick={() => setArgs({ ...args, "": "" })}
          className="w-full"
          disabled={Object.prototype.hasOwnProperty.call(args, "")}
        >
          <Plus className="h-4 w-4" /> Add argument
        </Button>
      </div>

      <Field label="Output variable">
        <input
          className={inputClass}
          value={String(data.outputVar ?? "")}
          onChange={(e) => onChange({ outputVar: e.target.value })}
        />
      </Field>
    </>
  );
}

function ConditionFields({
  data,
  onChange,
}: {
  data: Record<string, unknown>;
  onChange: (patch: Record<string, unknown>) => void;
}) {
  return (
    <>
      <Field label="Left">
        <input
          className={inputClass}
          value={String(data.left ?? "")}
          onChange={(e) => onChange({ left: e.target.value })}
          placeholder="{{var}} or literal"
        />
      </Field>
      <Field label="Operator">
        <select
          className={inputClass}
          value={String(data.op ?? "==")}
          onChange={(e) => onChange({ op: e.target.value })}
        >
          {OPS.map((o) => (
            <option key={o} value={o}>
              {o}
            </option>
          ))}
        </select>
      </Field>
      <Field label="Right">
        <input
          className={inputClass}
          value={String(data.right ?? "")}
          onChange={(e) => onChange({ right: e.target.value })}
          placeholder="{{var}} or literal"
        />
      </Field>
      <p className="text-xs text-muted">
        Wire the <span className="text-success">true</span> and{" "}
        <span className="text-danger">false</span> handles to the next nodes.
      </p>
    </>
  );
}

function MemoryFields({
  data,
  onChange,
}: {
  data: Record<string, unknown>;
  onChange: (patch: Record<string, unknown>) => void;
}) {
  return (
    <>
      <Field label="Operation">
        <select
          className={inputClass}
          value={String(data.op ?? "set")}
          onChange={(e) => onChange({ op: e.target.value })}
        >
          <option value="set">set</option>
          <option value="get">get</option>
        </select>
      </Field>
      <Field label="Key">
        <input
          className={inputClass}
          value={String(data.key ?? "")}
          onChange={(e) => onChange({ key: e.target.value })}
        />
      </Field>
      <Field label="Variable">
        <input
          className={inputClass}
          value={String(data.var ?? "")}
          onChange={(e) => onChange({ var: e.target.value })}
          placeholder="read from (set) / write to (get)"
        />
      </Field>
    </>
  );
}

function OutputFields({
  data,
  onChange,
}: {
  data: Record<string, unknown>;
  onChange: (patch: Record<string, unknown>) => void;
}) {
  return (
    <Field label="Template">
      <textarea
        className={`${inputClass} min-h-[140px] resize-y font-mono`}
        value={String(data.template ?? "")}
        onChange={(e) => onChange({ template: e.target.value })}
        placeholder="Final output, e.g. {{answer}}"
      />
    </Field>
  );
}
