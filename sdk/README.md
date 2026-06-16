# Resolve Agent SDK

A tiny typed client for the Resolve platform API — build agents in the visual
builder, then run them programmatically.

## Install

```bash
npm install resolve-agent-sdk
```

(or copy `index.ts` into your project — it has zero dependencies)

## Usage

```ts
import { ResolveClient } from "resolve-agent-sdk";

const resolve = new ResolveClient({ apiKey: process.env.RESOLVE_API_KEY! });

// list your agents
const { agents } = await resolve.listAgents();

// run one
const run = await resolve.runAgent(agents[0].id, { query: "What is our refund policy?" });
console.log(run.output);   // the agent's output
console.log(run.costUsd);  // token cost of the run
```

Get an API key in the app under **Settings → API keys**.

## REST API

The SDK wraps two endpoints (auth: `Authorization: Bearer rk_live_...`):

| Method | Path | Body | Returns |
|---|---|---|---|
| `GET` | `/api/v1/agents` | — | `{ agents: [...] }` |
| `POST` | `/api/v1/agents/:id/run` | `{ "input": { ... } }` | `{ executionId, status, output, costUsd }` |

### curl

```bash
curl https://resolve-green-xi.vercel.app/api/v1/agents \
  -H "Authorization: Bearer $RESOLVE_API_KEY"

curl -X POST https://resolve-green-xi.vercel.app/api/v1/agents/AGENT_ID/run \
  -H "Authorization: Bearer $RESOLVE_API_KEY" \
  -H "Content-Type: application/json" \
  -d '{"input": {"query": "hello"}}'
```
