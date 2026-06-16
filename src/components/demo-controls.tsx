"use client";

/* ⚠️  DEMO CONTROLS — REMOVE BEFORE PRODUCTION (see src/app/demo-actions.ts header) */

import { useState, useTransition } from "react";
import { Database, Eraser, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { seedDemoData, clearDemoData } from "@/app/demo-actions";

export function DemoControls() {
  const [pending, start] = useTransition();
  const [msg, setMsg] = useState<string | null>(null);
  const [action, setAction] = useState<"seed" | "clear" | null>(null);

  const seed = () =>
    start(async () => {
      setAction("seed");
      setMsg(null);
      try {
        const s = await seedDemoData();
        setMsg(
          `Seeded: ${s.tickets} tickets, ${s.knowledgeArticles} KB articles, ${s.evalCases} eval cases, ${s.communityAgents} marketplace agents, ${s.draftAgents} builder drafts.`,
        );
      } catch (e) {
        setMsg(`Error: ${e instanceof Error ? e.message : String(e)}`);
      }
    });

  const clear = () =>
    start(async () => {
      setAction("clear");
      setMsg(null);
      try {
        await clearDemoData();
        setMsg("Cleared to a fresh empty state.");
      } catch (e) {
        setMsg(`Error: ${e instanceof Error ? e.message : String(e)}`);
      }
    });

  return (
    <div className="rounded-[var(--radius)] border border-dashed border-border bg-surface/60 p-4">
      <div className="flex items-center gap-2 text-xs font-medium uppercase tracking-wide text-muted">
        <Database className="h-3.5 w-3.5" />
        Demo data <span className="font-normal normal-case">— populate or reset the app</span>
      </div>
      <div className="mt-3 flex flex-wrap gap-2">
        <Button onClick={seed} disabled={pending} size="sm">
          {pending && action === "seed" ? <Loader2 className="h-4 w-4 animate-spin" /> : <Database className="h-4 w-4" />}
          Seed demo data
        </Button>
        <Button onClick={clear} disabled={pending} size="sm" variant="outline">
          {pending && action === "clear" ? <Loader2 className="h-4 w-4 animate-spin" /> : <Eraser className="h-4 w-4" />}
          Clear to empty
        </Button>
      </div>
      {msg && <p className="mt-3 text-xs text-muted">{msg}</p>}
    </div>
  );
}
