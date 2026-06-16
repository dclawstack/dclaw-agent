# DClaw Agent → Resolve — Build Roadmap

> **Product:** Resolve — an AI Support Agent that autonomously resolves Tier-1 support
> tickets, escalates the ~10% it can't, and shows a full trace + confidence + cost per ticket.
> **Buyer:** support / CX leads. **Pricing:** per resolved ticket.
> **Pitch:** "Connect your inbox. Watch it resolve your last N tickets correctly, with a trace for each. Pay per resolution."

## Architecture (locked)
- **Frontend + backend:** one Next.js 15 (App Router) app, serverless on **Vercel**, auto-deploy from git.
- **DB:** **Neon Postgres** (+ pgvector for RAG), accessed via Drizzle ORM + `@neondatabase/serverless`.
- **AI:** **OpenRouter** only. A model router + consensus layer picks the cheapest model that clears a confidence bar, escalating to stronger models / multi-model consensus only on hard or high-stakes steps (token-efficient).
- **Auth:** Clerk if keys provided, else lightweight email+password on Neon.
- **Progress tracking:** roadmap + metrics live in Neon (`roadmap_milestones`, `roadmap_tasks`, `progress_metrics`) and render on an internal `/build` dashboard. This file mirrors that state until the DB is live.

## Engine principles
- **Durable-ish serverless:** every run is a persisted state machine (`agent_runs` + `run_steps`). A run can resume from its last persisted step — works within Vercel's serverless model, no always-on worker.
- **Confidence-gated autonomy:** agent self-scores; below threshold → escalate to human queue instead of replying.
- **Everything traced:** each step records model, tokens, latency, cost, input/output. Trace is both the debugger and the proof-of-work for the customer.

---

## Milestones

### M0 — Foundation & Infra  _(blocked on PROJECT-KEYS.md)_
- [ ] Provision Neon project + database + enable pgvector
- [ ] Scaffold Next.js 15 full-stack app (TS strict, Tailwind, shadcn/ui)
- [ ] Drizzle ORM wired to Neon; migration tooling
- [ ] Link Vercel project, set env vars via CLI, connect git auto-deploy
- [ ] Auth wired (Clerk or lightweight)

### M1 — Domain data model
- [ ] Schema: organizations, users, tickets, ticket_messages, knowledge_articles (+embeddings), agent_runs, run_steps, escalations, eval_suites, eval_cases, eval_results, roadmap_*, progress_metrics
- [ ] Migrations applied to Neon
- [ ] Demo seed: a fake SaaS company's KB + ~30 realistic tickets

### M2 — AI engine
- [ ] OpenRouter client (streaming, cost accounting from usage)
- [ ] Model router + consensus (cheap-first, escalate on low confidence / high stakes)
- [ ] RAG retrieval over knowledge_articles (pgvector)
- [ ] Resolution agent: retrieve → draft → self-critique → confidence → resolve|escalate
- [ ] Full step-trace persistence + cost/token rollups

### M3 — Eval harness (the moat)
- [ ] Golden eval suite of real-shaped ticket→expected-resolution cases
- [ ] Eval runner with LLM-judge scoring + deterministic checks
- [ ] Pass-rate / regression metrics surfaced in UI

### M4 — Product UI
- [ ] Dashboard: resolution rate, escalation rate, $/ticket, tokens, latency
- [ ] Ticket inbox (list/filter) + detail with full agent trace viewer
- [ ] Escalation queue (human-in-the-loop approve/edit/send)
- [ ] Knowledge base manager (CRUD + re-embed)
- [ ] Evals page (run suite, view pass rate, diffs)
- [ ] `/build` internal progress dashboard (DB-backed)

### M5 — Billing  _(optional, needs Stripe keys)_
- [ ] Stripe metered billing — one usage record per resolved ticket
- [ ] Pricing/usage page

### M6 — Ship
- [ ] CI green, typecheck/lint pass
- [ ] Production deploy on Vercel + smoke test
- [ ] README / demo script

---

## Status — 🟢 LIVE (2026-06-16)
- **Deployed to production:** https://resolve-green-xi.vercel.app
- **Health:** `/api/health` → `{"status":"ok","db":"connected"}` · all 8 routes 200.
- **Neon Postgres** provisioned, migrated, seeded (Acme Cloud demo).
- **AI engine validated against live OpenRouter:** golden eval 8/12 (66.7%), all
  sensitive cases correctly escalated (100% safety). Cost ≈ $0.003/ticket.
- **Git auto-deploy** connected (github.com/dclawstack/dclaw-agent); pushes build on Vercel.
- Branch: `rebuild/resolve-ai-support-agent`.

| Milestone | State |
|---|---|
| M0 Scaffold | ✅ done |
| M1 Data model + migration | ✅ done (applied to Neon) |
| M2 AI engine | ✅ done (live OpenRouter) |
| M3 Eval harness | ✅ done (ran live) |
| M4 Product UI | ✅ done |
| M0b Provision + deploy | ✅ done — LIVE |
| M6 Ship | ✅ done |
| M5 Billing | ⏸ optional / later (Stripe per-resolution) |

## Progress metrics (mirrored from DB once live)
| Metric | Target | Current |
|---|---|---|
| Milestones complete | 6 / 6 | 5 / 6 (build) |
| Local build green | yes | ✅ yes |
| Neon provisioned | yes | no (needs key) |
| Deployed to Vercel | yes | no (needs key) |
| Demo resolution rate | ≥ 80% on golden suite | — (after deploy + eval) |

_Last updated: 2026-06-15_
