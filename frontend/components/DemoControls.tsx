"use client";

/**
 * Demo seed/clear controls.
 *
 * Self-contained widget — to remove the demo feature entirely:
 *   1. Delete this file.
 *   2. Remove the <DemoControls /> usage in app/page.tsx.
 *   3. Delete backend/app/api/v1/endpoints/demo.py + its include_router line.
 */
import { useState } from "react";

const BASE = process.env.NEXT_PUBLIC_API_URL || "";

type SeedResult = {
  status: string;
  demo_email?: string;
  demo_password?: string;
  agents?: number;
  teams?: number;
  memories?: number;
  installs?: number;
  runs?: number;
  team_runs?: number;
};

type ClearResult = {
  status: string;
  agents: number;
  runs: number;
  step_logs: number;
  teams: number;
  team_runs: number;
  memories: number;
  user: number;
};

async function postJson<T>(path: string): Promise<T> {
  const res = await fetch(`${BASE}${path}`, { method: "POST" });
  if (!res.ok) throw new Error(await res.text());
  return (await res.json()) as T;
}

export default function DemoControls() {
  const [busy, setBusy] = useState<"seed" | "clear" | null>(null);
  const [msg, setMsg] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);

  async function onSeed() {
    setBusy("seed");
    setErr(null);
    setMsg(null);
    try {
      const r = await postJson<SeedResult>("/api/v1/agent/demo/seed");
      if (r.status === "seeded") {
        setMsg(
          `Seeded ${r.agents} agents, ${r.teams} teams, ${r.runs} runs, ` +
            `${r.team_runs} team runs, ${r.memories} memories, ${r.installs} installs. ` +
            `Sign in as ${r.demo_email} / ${r.demo_password}`
        );
      } else {
        setMsg(
          `Demo data already present. Sign in as ${r.demo_email} / ${r.demo_password}`
        );
      }
    } catch (e) {
      setErr(e instanceof Error ? e.message : "Seed failed");
    } finally {
      setBusy(null);
    }
  }

  async function onClear() {
    if (!confirm("Delete the demo user, agents, teams, memories, and installs?")) return;
    setBusy("clear");
    setErr(null);
    setMsg(null);
    try {
      const r = await postJson<ClearResult>("/api/v1/agent/demo/clear");
      setMsg(
        `Cleared ${r.agents} agents, ${r.teams} teams, ${r.memories} memories, ` +
          `${r.runs} runs, ${r.team_runs} team runs, ${r.user} user.`
      );
    } catch (e) {
      setErr(e instanceof Error ? e.message : "Clear failed");
    } finally {
      setBusy(null);
    }
  }

  return (
    <section
      data-demo-controls
      className="bg-amber-50 border-y border-amber-200"
    >
      <div className="max-w-6xl mx-auto px-6 py-6 flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
        <div className="flex-1">
          <div className="flex items-center gap-2 mb-1">
            <span className="inline-flex items-center px-2 py-0.5 rounded text-[10px] font-bold tracking-wide text-amber-900 bg-amber-200 uppercase">
              Demo
            </span>
            <h3 className="text-sm font-semibold text-amber-900">
              Try the app with sample data
            </h3>
          </div>
          <p className="text-sm text-amber-800/80">
            Seed loads 6 agents, 2 teams, run history with step logs, 8
            memories, and marketplace installs under{" "}
            <code className="font-mono">demo@dclawstack.io</code>. Clear wipes
            them so you can start fresh.
          </p>
        </div>
        <div className="flex items-center gap-2 shrink-0">
          <button
            onClick={onSeed}
            disabled={busy !== null}
            className="px-4 py-2 rounded-lg bg-amber-600 text-white text-sm font-medium hover:bg-amber-700 disabled:opacity-50 disabled:cursor-not-allowed transition"
          >
            {busy === "seed" ? "Seeding…" : "Seed demo data"}
          </button>
          <button
            onClick={onClear}
            disabled={busy !== null}
            className="px-4 py-2 rounded-lg bg-white text-amber-900 text-sm font-medium border border-amber-300 hover:bg-amber-100 disabled:opacity-50 disabled:cursor-not-allowed transition"
          >
            {busy === "clear" ? "Clearing…" : "Clear demo data"}
          </button>
        </div>
      </div>
      {(msg || err) && (
        <div className="max-w-6xl mx-auto px-6 pb-4">
          {msg && (
            <div className="text-sm text-amber-900 bg-amber-100 border border-amber-200 rounded px-3 py-2">
              {msg}
            </div>
          )}
          {err && (
            <div className="text-sm text-red-800 bg-red-50 border border-red-200 rounded px-3 py-2">
              {err}
            </div>
          )}
        </div>
      )}
    </section>
  );
}
