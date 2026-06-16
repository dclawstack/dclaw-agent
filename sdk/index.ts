/**
 * Resolve Agent SDK — a tiny typed client for the Resolve platform API.
 *
 *   import { ResolveClient } from "resolve-agent-sdk";
 *   const resolve = new ResolveClient({ apiKey: process.env.RESOLVE_API_KEY! });
 *   const { agents } = await resolve.listAgents();
 *   const run = await resolve.runAgent(agents[0].id, { query: "hello" });
 *   console.log(run.output);
 */
export interface ResolveClientOptions {
  apiKey: string;
  /** Defaults to the public Resolve deployment. */
  baseUrl?: string;
}

export interface AgentSummary {
  id: string;
  name: string;
  description: string | null;
  status: "draft" | "published";
  updatedAt: string;
}

export interface RunResult {
  executionId: string;
  status: "succeeded" | "failed";
  output: unknown;
  costUsd: number;
}

export class ResolveClient {
  private apiKey: string;
  private baseUrl: string;

  constructor(opts: ResolveClientOptions) {
    if (!opts.apiKey) throw new Error("ResolveClient: apiKey is required");
    this.apiKey = opts.apiKey;
    this.baseUrl = (opts.baseUrl ?? "https://resolve-green-xi.vercel.app").replace(/\/$/, "");
  }

  private async request<T>(path: string, init?: RequestInit): Promise<T> {
    const res = await fetch(`${this.baseUrl}/api/v1${path}`, {
      ...init,
      headers: {
        Authorization: `Bearer ${this.apiKey}`,
        "Content-Type": "application/json",
        ...(init?.headers ?? {}),
      },
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      throw new Error(`Resolve API ${res.status}: ${(data as { error?: string }).error ?? res.statusText}`);
    }
    return data as T;
  }

  /** List the agents in your organization. */
  listAgents(): Promise<{ agents: AgentSummary[] }> {
    return this.request("/agents");
  }

  /** Run an agent by id with an input object; resolves to its output + trace ref. */
  runAgent(agentId: string, input: Record<string, unknown> = {}): Promise<RunResult> {
    return this.request(`/agents/${agentId}/run`, {
      method: "POST",
      body: JSON.stringify({ input }),
    });
  }
}
