import Link from "next/link";
import {
  Bot,
  Workflow,
  Store,
  Code2,
  ShieldCheck,
  GitBranch,
  Gauge,
  ScrollText,
  ArrowRight,
  Sparkles,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { DemoControls } from "@/components/demo-controls"; // ⚠️ demo-only, see demo-actions.ts

const features = [
  {
    icon: Bot,
    title: "Autonomous ticket resolution",
    body: "The support agent retrieves your knowledge base, drafts a reply, self-critiques, and a multi-model consensus decides whether to send — resolving routine tickets end to end.",
  },
  {
    icon: ShieldCheck,
    title: "Confidence-gated + human-in-the-loop",
    body: "Sends only above your confidence threshold. Anything sensitive — refunds, legal, security, deletions — lands in a human queue with a ready-to-edit draft.",
  },
  {
    icon: Workflow,
    title: "Visual agent builder",
    body: "Compose agents on a canvas from Input, LLM, Tool, Condition, Memory, and Output nodes. Run them with live input and inspect every step of the trace.",
  },
  {
    icon: Store,
    title: "Marketplace",
    body: "Publish your agents, install community agents in one click, and rate what works. Each install clones the graph straight into your workspace.",
  },
  {
    icon: Code2,
    title: "SDK & REST API",
    body: "Run any agent programmatically with a bearer-token API and a typed TypeScript client. Build it visually, ship it in code.",
  },
  {
    icon: ScrollText,
    title: "Eval harness",
    body: "A golden test suite with an LLM judge scores every change, so resolution quality is measured — not guessed. The current demo suite passes 12/12.",
  },
];

const pipeline = ["Retrieve", "Draft", "Self-critique", "Consensus vote", "Resolve / Escalate"];

export default function Landing() {
  return (
    <div className="min-h-screen bg-bg text-fg">
      {/* nav */}
      <header className="sticky top-0 z-20 border-b border-border bg-bg/80 backdrop-blur">
        <div className="mx-auto flex h-14 max-w-6xl items-center justify-between px-6">
          <div className="flex items-center gap-2">
            <span className="flex h-6 w-6 items-center justify-center rounded-[var(--radius)] bg-brand text-xs font-bold text-brand-fg">R</span>
            <span className="text-sm font-semibold tracking-tight">Resolve</span>
          </div>
          <nav className="hidden gap-6 text-sm text-muted sm:flex">
            <Link href="/dashboard" className="hover:text-fg">Console</Link>
            <Link href="/builder" className="hover:text-fg">Builder</Link>
            <Link href="/marketplace" className="hover:text-fg">Marketplace</Link>
            <Link href="/settings/api" className="hover:text-fg">API</Link>
            <Link href="/build" className="hover:text-fg">Build log</Link>
          </nav>
          <Link href="/dashboard"><Button size="sm">Open console</Button></Link>
        </div>
      </header>

      {/* hero */}
      <section className="relative overflow-hidden">
        <div
          className="pointer-events-none absolute inset-0 opacity-60"
          style={{ background: "radial-gradient(60% 60% at 50% 0%, rgba(139,92,246,0.18), transparent 70%)" }}
        />
        <div className="relative mx-auto max-w-6xl px-6 pb-16 pt-20">
          <Badge tone="brand"><Sparkles className="mr-1 h-3 w-3" /> AI Support Agent + Agent Platform</Badge>
          <h1 className="mt-6 max-w-3xl text-5xl font-semibold leading-[1.05] tracking-tight sm:text-6xl">
            Resolve support tickets autonomously.
            <br />
            <span className="bg-gradient-to-r from-brand to-fuchsia-400 bg-clip-text text-transparent">Build any agent visually.</span>
          </h1>
          <p className="mt-6 max-w-2xl text-lg text-muted">
            Resolve is a vertical AI support agent and a full agent platform in one. Connect a
            knowledge base and it resolves the routine ~90% with a trace for every reply — then build,
            publish, and ship custom agents of your own.
          </p>
          <div className="mt-8 flex flex-wrap gap-3">
            <Link href="/dashboard"><Button size="lg">Open the console <ArrowRight className="h-4 w-4" /></Button></Link>
            <Link href="/builder"><Button size="lg" variant="outline">Try the builder</Button></Link>
            <Link href="/marketplace"><Button size="lg" variant="ghost">Browse marketplace</Button></Link>
          </div>

          <div className="mt-10 max-w-xl">
            <DemoControls />
          </div>
        </div>
      </section>

      {/* two products */}
      <section className="mx-auto max-w-6xl px-6 py-12">
        <div className="grid gap-4 md:grid-cols-2">
          <div className="card p-6">
            <Bot className="h-6 w-6 text-brand" />
            <h3 className="mt-4 text-lg font-semibold">The Support Agent</h3>
            <p className="mt-2 text-sm text-muted">
              A ready-to-run vertical: inbox, autonomous resolution, escalation queue, knowledge base,
              and an eval suite. Priced per resolved ticket.
            </p>
            <Link href="/dashboard" className="mt-4 inline-flex items-center gap-1 text-sm text-brand hover:underline">
              Open console <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>
          <div className="card p-6">
            <Workflow className="h-6 w-6 text-brand" />
            <h3 className="mt-4 text-lg font-semibold">The Agent Platform</h3>
            <p className="mt-2 text-sm text-muted">
              Build agents on a visual canvas, run them with full tracing, publish to the marketplace,
              and call them from your own code via the SDK and REST API.
            </p>
            <Link href="/builder" className="mt-4 inline-flex items-center gap-1 text-sm text-brand hover:underline">
              Open builder <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>
        </div>
      </section>

      {/* feature grid */}
      <section className="mx-auto max-w-6xl px-6 py-12">
        <h2 className="text-2xl font-semibold tracking-tight">Everything in the box</h2>
        <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {features.map(({ icon: Icon, title, body }) => (
            <div key={title} className="card p-5">
              <Icon className="h-5 w-5 text-brand" />
              <h3 className="mt-3 font-medium">{title}</h3>
              <p className="mt-2 text-sm text-muted">{body}</p>
            </div>
          ))}
        </div>
      </section>

      {/* pipeline */}
      <section className="mx-auto max-w-6xl px-6 py-12">
        <div className="card p-8">
          <h2 className="text-2xl font-semibold tracking-tight">How the agent decides</h2>
          <p className="mt-2 max-w-2xl text-sm text-muted">
            Every run is a traced, confidence-gated pipeline. The cheapest capable model runs first;
            stronger models and multi-model consensus kick in only on the decision that matters.
          </p>
          <div className="mt-6 flex flex-wrap items-center gap-2">
            {pipeline.map((step, i) => (
              <div key={step} className="flex items-center gap-2">
                <span className="rounded-full border border-border bg-surface-2 px-3 py-1.5 text-sm">{step}</span>
                {i < pipeline.length - 1 && <ArrowRight className="h-4 w-4 text-muted" />}
              </div>
            ))}
          </div>
          <div className="mt-8 grid gap-4 sm:grid-cols-3">
            {[
              { icon: Gauge, t: "Token-efficient", d: "Cheap→strong tier routing; consensus only when it counts." },
              { icon: ScrollText, t: "Fully traced", d: "Every step, model, token, and cost is inspectable." },
              { icon: GitBranch, t: "Serverless", d: "Next.js on Vercel, Neon Postgres, OpenRouter — auto-deploy from git." },
            ].map(({ icon: Icon, t, d }) => (
              <div key={t} className="flex gap-3">
                <Icon className="h-5 w-5 shrink-0 text-brand" />
                <div>
                  <div className="text-sm font-medium">{t}</div>
                  <div className="text-sm text-muted">{d}</div>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* cta */}
      <section className="mx-auto max-w-6xl px-6 py-16">
        <div className="card flex flex-col items-center gap-4 p-10 text-center">
          <h2 className="text-3xl font-semibold tracking-tight">See it with real data</h2>
          <p className="max-w-xl text-muted">
            Use the demo controls above to seed a full workspace — a sample SaaS knowledge base, ~30
            tickets, a golden eval suite, and a populated marketplace — then explore the console, or
            clear it back to an empty state.
          </p>
          <div className="flex gap-3">
            <Link href="/dashboard"><Button size="lg">Open the console <ArrowRight className="h-4 w-4" /></Button></Link>
            <Link href="/build"><Button size="lg" variant="outline">See the build log</Button></Link>
          </div>
        </div>
      </section>

      <footer className="border-t border-border">
        <div className="mx-auto max-w-6xl px-6 py-8 text-sm text-muted">
          Resolve — AI Support Agent &amp; Agent Platform. Next.js · Neon · OpenRouter.
        </div>
      </footer>
    </div>
  );
}
