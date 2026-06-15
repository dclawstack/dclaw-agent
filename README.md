# Resolve — AI Support Agent

> Connect your inbox. Resolve autonomously resolves Tier-1 support tickets,
> escalates the ~10% it can't, and ships a full trace + confidence + cost for
> every one. Priced per resolved ticket.

A focused vertical rebuild of the former horizontal agent builder: one Next.js
full-stack app, serverless on Vercel, Neon Postgres, OpenRouter for AI.

## How it works

The resolution agent runs a traced pipeline per ticket:

```
retrieve (KB, full-text) → draft (cheap model, escalate tiers if weak)
  → self-critique (QA pass) → consensus decide (multi-model vote)
  → resolve  (confidence ≥ org threshold)  |  escalate (human queue, with draft)
```

- **Token-efficient routing** — the cheapest model that clears the bar; stronger
  models and multi-model **consensus** only on the resolve/escalate decision.
- **Confidence-gated autonomy** — sends only above your threshold; everything
  else lands in the human-in-the-loop queue with a ready-to-edit draft.
- **Everything traced** — every step's model, tokens, latency, cost, and I/O is
  persisted to `run_steps` and inspectable in the UI.
- **Evals as the moat** — a golden suite + LLM judge scores every change so
  resolution quality is measured, not vibes.

## Stack

| Layer | Choice |
|---|---|
| App | Next.js 15 (App Router), React 19, server actions |
| Hosting | Vercel (serverless), git auto-deploy |
| DB | Neon Postgres + Drizzle ORM (`@neondatabase/serverless`) |
| AI | OpenRouter only — router + consensus over tiered models |
| Styling | Tailwind v4 |

## Quick start (local)

```bash
npm install
# put DATABASE_URL (Neon) + OPENROUTER_API_KEY in .env.local
npm run db:migrate     # apply schema (+ pg_trgm)
npm run db:seed        # demo org "Acme Cloud": KB + ~30 tickets + golden evals
npm run dev            # http://localhost:3000
npm run eval           # run the golden suite, print pass rate + cost
```

## Provision + deploy (one command)

Fill `PROJECT-KEYS.md` (Neon API key, Vercel token, OpenRouter key), then:

```bash
npm run deploy
```

This provisions Neon, writes env, migrates + seeds, links Vercel, pushes env
vars, connects git auto-deploy, deploys to production, and runs the eval suite.
After the first deploy, every push to the connected branch auto-deploys.

## Pages

| Route | What |
|---|---|
| `/` | Landing |
| `/dashboard` | Resolution/escalation rate, $/ticket, tokens, latency; "run on all open" |
| `/dashboard/tickets` · `/[id]` | Inbox + ticket detail with the full agent trace |
| `/dashboard/escalations` | Human-in-the-loop queue (approve/edit/send) |
| `/dashboard/knowledge` | Knowledge base manager (RAG source) |
| `/dashboard/evals` | Run the golden suite, view pass rate per case |
| `/build` | Live build roadmap + progress metrics (read from Postgres) |
| `/api/health` | DB connectivity smoke check |

## Notes

- **v1 is single-tenant demo mode** (operates on the seeded org). Clerk auth and
  Stripe per-resolution billing are wired as optional follow-ups (`PROJECT-KEYS.md`).
- The previous FastAPI backend + old frontend are archived under `legacy/`.
- Roadmap, status, and architecture decisions: see `ROADMAP.md`.
