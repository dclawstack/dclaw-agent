"use client";

import { useState, useTransition } from "react";
import { Button } from "@/components/ui/button";
import { createApiKey, revokeApiKey } from "@/app/builder-actions";
import { relativeTime } from "@/lib/utils";
import { Copy, Check, Trash2 } from "lucide-react";

interface KeyRow {
  id: string;
  name: string;
  prefix: string;
  lastUsedAt: Date | null;
  createdAt: Date;
}

export function ApiKeys({ keys }: { keys: KeyRow[] }) {
  const [name, setName] = useState("");
  const [fresh, setFresh] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [pending, start] = useTransition();

  const create = () =>
    start(async () => {
      const full = await createApiKey(name || "default");
      setFresh(full);
      setName("");
    });

  return (
    <div className="space-y-4">
      <div className="flex gap-2">
        <input
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder="Key name (e.g. production)"
          className="h-9 flex-1 rounded-[var(--radius)] border border-border bg-surface-2 px-3 text-sm text-fg outline-none focus:ring-2 focus:ring-brand/40"
        />
        <Button onClick={create} disabled={pending}>
          {pending ? "Creating…" : "Create key"}
        </Button>
      </div>

      {fresh && (
        <div className="rounded-[var(--radius)] border border-brand/40 bg-brand/10 p-4">
          <div className="text-xs text-muted">
            Copy this key now — it won&apos;t be shown again.
          </div>
          <div className="mt-2 flex items-center gap-2">
            <code className="flex-1 truncate rounded bg-surface px-3 py-2 text-sm text-fg">{fresh}</code>
            <Button
              size="icon"
              variant="outline"
              onClick={() => {
                navigator.clipboard.writeText(fresh);
                setCopied(true);
                setTimeout(() => setCopied(false), 1500);
              }}
            >
              {copied ? <Check className="h-4 w-4 text-success" /> : <Copy className="h-4 w-4" />}
            </Button>
          </div>
        </div>
      )}

      <div className="overflow-hidden rounded-[var(--radius)] border border-border">
        <table className="w-full text-sm">
          <thead className="bg-surface-2 text-left text-xs text-muted">
            <tr>
              <th className="px-4 py-2 font-medium">Name</th>
              <th className="px-4 py-2 font-medium">Key</th>
              <th className="px-4 py-2 font-medium">Last used</th>
              <th className="px-4 py-2 font-medium">Created</th>
              <th className="px-4 py-2"></th>
            </tr>
          </thead>
          <tbody>
            {keys.length === 0 ? (
              <tr>
                <td colSpan={5} className="px-4 py-6 text-center text-muted">
                  No API keys yet.
                </td>
              </tr>
            ) : (
              keys.map((k) => (
                <tr key={k.id} className="border-t border-border">
                  <td className="px-4 py-2 text-fg">{k.name}</td>
                  <td className="px-4 py-2 font-mono text-muted">{k.prefix}…</td>
                  <td className="px-4 py-2 text-muted">{k.lastUsedAt ? relativeTime(k.lastUsedAt) : "never"}</td>
                  <td className="px-4 py-2 text-muted">{relativeTime(k.createdAt)}</td>
                  <td className="px-4 py-2 text-right">
                    <Button
                      size="icon"
                      variant="ghost"
                      onClick={() => start(async () => void (await revokeApiKey(k.id)))}
                      disabled={pending}
                    >
                      <Trash2 className="h-4 w-4 text-danger" />
                    </Button>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
