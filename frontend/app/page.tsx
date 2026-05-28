"use client";

import Link from "next/link";
import { useEffect, useState } from "react";

import { getStoredUser, type User } from "@/lib/auth";
// Demo seed/clear — delete this import and the <DemoControls /> usage below to remove.
import DemoControls from "@/components/DemoControls";

export default function Home() {
  // Default to Landing for SSR + first paint so crawlers and anon users get
  // real content. The Dashboard swap happens after hydration if a token is
  // present in localStorage.
  const [user, setUser] = useState<User | null>(null);

  useEffect(() => {
    setUser(getStoredUser());
    const refresh = () => setUser(getStoredUser());
    window.addEventListener("dclaw-auth-changed", refresh);
    return () => window.removeEventListener("dclaw-auth-changed", refresh);
  }, []);

  if (user) return <Dashboard name={user.display_name} />;
  return <Landing />;
}

/* ---------------------------------------------------------------- Landing */

function Landing() {
  return (
    <>
      <Hero />
      {/* Demo seed/clear panel — remove this line + the import to drop the feature. */}
      <DemoControls />
      <SocialProof />
      <Features />
      <HowItWorks />
      <WhyUs />
      <FinalCta />
      <Footer />
    </>
  );
}

function Hero() {
  return (
    <section className="relative overflow-hidden bg-gradient-to-b from-purple-50 via-white to-white">
      <div className="absolute inset-0 -z-10">
        <div className="absolute top-0 left-1/2 -translate-x-1/2 w-[1200px] h-[600px] bg-gradient-to-br from-purple-300/40 via-violet-200/30 to-transparent blur-3xl rounded-full" />
      </div>
      <div className="max-w-6xl mx-auto px-6 pt-24 pb-20 text-center">
        <span className="inline-flex items-center gap-2 px-3 py-1 text-xs font-medium text-purple-800 bg-purple-100 rounded-full mb-6">
          <span className="w-1.5 h-1.5 bg-purple-500 rounded-full animate-pulse" />
          v1.2 — Now with auth, real runs, and a tool marketplace
        </span>
        <h1 className="text-5xl md:text-7xl font-bold tracking-tight text-gray-900 mb-6">
          The <span className="text-purple-700">Shopify</span> for AI agents
        </h1>
        <p className="text-lg md:text-xl text-gray-600 max-w-2xl mx-auto mb-10">
          Build, run, and monetize AI agents without writing infrastructure.
          Visual builder, sandboxed tools, multi-agent teams, long-term memory —
          and a marketplace so other people pay you for your work.
        </p>
        <div className="flex items-center justify-center gap-3 flex-wrap">
          <Link
            href="/register"
            className="px-6 py-3 rounded-lg bg-purple-700 text-white font-medium hover:bg-purple-800 transition shadow-lg shadow-purple-700/20"
          >
            Get started — free
          </Link>
          <Link
            href="/marketplace"
            className="px-6 py-3 rounded-lg bg-white text-purple-800 font-medium border border-purple-200 hover:bg-purple-50 transition"
          >
            Browse the marketplace →
          </Link>
        </div>
        <p className="text-xs text-gray-500 mt-6">
          Self-hostable · MIT-licensed · Local-first LLM via Ollama
        </p>
      </div>
    </section>
  );
}

function SocialProof() {
  const stats = [
    { value: "5", label: "Built-in tools" },
    { value: "3", label: "Memory types" },
    { value: "1-click", label: "Marketplace installs" },
    { value: "100%", label: "Open source" },
  ];
  return (
    <section className="border-y border-gray-100 bg-white">
      <div className="max-w-6xl mx-auto px-6 py-10 grid grid-cols-2 md:grid-cols-4 gap-6 text-center">
        {stats.map((s) => (
          <div key={s.label}>
            <div className="text-3xl font-bold text-gray-900">{s.value}</div>
            <div className="text-sm text-gray-500 mt-1">{s.label}</div>
          </div>
        ))}
      </div>
    </section>
  );
}

const FEATURES = [
  {
    icon: "🧩",
    title: "Visual Agent Builder",
    desc: "Drag-and-drop canvas powered by React Flow. Chain inputs → LLMs → tools → outputs with conditional branches and memory lookups. No code required.",
    href: "/builder",
    cta: "Open builder",
  },
  {
    icon: "🛠️",
    title: "Sandboxed Tool Library",
    desc: "Five battle-tested builtins: web search, calculator, HTTP caller, file reader, and a code executor running in an isolated subprocess. Install with one click.",
    href: "/tools",
    cta: "See the catalog",
  },
  {
    icon: "👥",
    title: "Multi-Agent Teams",
    desc: "Compose specialised agents into sequential workflows — a researcher hands off to a writer, who hands off to a reviewer. Live step logs per run.",
    href: "/teams",
    cta: "Build a team",
  },
  {
    icon: "🧠",
    title: "Long-Term Memory",
    desc: "Episodic, semantic, and preference memory backed by BM25 retrieval. Learn user preferences from natural text, consolidate low-importance entries automatically.",
    href: "/memory",
    cta: "Inspect memories",
  },
  {
    icon: "🛒",
    title: "Agent Marketplace",
    desc: "Publish your agent and let other users install it with one click. Real install counts, owner attribution, and revenue-share coming in v1.3.",
    href: "/marketplace",
    cta: "Browse agents",
  },
  {
    icon: "📈",
    title: "Live Runs & Observability",
    desc: "Watch every run unfold in real time via SSE. Per-step inputs and outputs, structured JSON logs with request IDs, deep health probes for the runtime.",
    href: "/runs",
    cta: "View run history",
  },
];

function Features() {
  return (
    <section className="bg-white">
      <div className="max-w-6xl mx-auto px-6 py-24">
        <div className="text-center mb-16">
          <h2 className="text-4xl md:text-5xl font-bold text-gray-900 mb-4">
            Everything you need to ship an agent
          </h2>
          <p className="text-lg text-gray-600 max-w-2xl mx-auto">
            Six primitives that compose into anything from a quick chatbot to a
            production-grade autonomous workflow.
          </p>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {FEATURES.map((f) => (
            <FeatureCard key={f.title} {...f} />
          ))}
        </div>
      </div>
    </section>
  );
}

function FeatureCard({
  icon,
  title,
  desc,
  href,
  cta,
}: {
  icon: string;
  title: string;
  desc: string;
  href: string;
  cta: string;
}) {
  return (
    <div className="group relative p-6 bg-white border border-gray-100 rounded-2xl hover:border-purple-200 hover:shadow-lg hover:shadow-purple-700/5 transition">
      <div className="text-3xl mb-4">{icon}</div>
      <h3 className="text-lg font-semibold text-gray-900 mb-2">{title}</h3>
      <p className="text-sm text-gray-600 leading-relaxed mb-4">{desc}</p>
      <Link
        href={href}
        className="text-sm font-medium text-purple-700 group-hover:text-purple-900 inline-flex items-center gap-1"
      >
        {cta}
        <span className="transition group-hover:translate-x-0.5">→</span>
      </Link>
    </div>
  );
}

const STEPS = [
  {
    num: "01",
    title: "Design",
    desc: "Drop nodes on the canvas. Wire an LLM to a web-search tool, add a condition, set a retry. Save the agent.",
  },
  {
    num: "02",
    title: "Run",
    desc: "Hit run. Watch step logs stream in. Every input, output, and decision is captured with timestamps and a request ID.",
  },
  {
    num: "03",
    title: "Publish",
    desc: "Flip is_public to true and your agent lands in the marketplace. Install counts and owner attribution are live from day one.",
  },
];

function HowItWorks() {
  return (
    <section className="bg-gradient-to-b from-white via-purple-50/50 to-white">
      <div className="max-w-6xl mx-auto px-6 py-24">
        <div className="text-center mb-16">
          <h2 className="text-4xl md:text-5xl font-bold text-gray-900 mb-4">
            From idea to marketplace in three steps
          </h2>
          <p className="text-lg text-gray-600 max-w-2xl mx-auto">
            We collapsed weeks of auth, infra, and deploy work into a single
            saved agent.
          </p>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
          {STEPS.map((s) => (
            <div
              key={s.num}
              className="p-8 bg-white rounded-2xl border border-gray-100 shadow-sm"
            >
              <div className="text-5xl font-bold text-purple-200 mb-4">
                {s.num}
              </div>
              <h3 className="text-xl font-semibold text-gray-900 mb-2">
                {s.title}
              </h3>
              <p className="text-gray-600 leading-relaxed">{s.desc}</p>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}

const WHY = [
  {
    title: "Self-hostable",
    body: "Run the whole stack on your laptop with SQLite + Ollama, or deploy the same image to Kubernetes via the included Helm chart. No vendor lock-in.",
  },
  {
    title: "Marketplace flywheel",
    body: "Open catalogue. Anyone can publish; install counts and owner attribution are tracked from the first install. Revenue share on the roadmap.",
  },
  {
    title: "Local-first LLM",
    body: "Defaults to Ollama for privacy and cost. OpenRouter fallback is wired for the moments you need cloud-grade reasoning.",
  },
  {
    title: "Production-grade runtime",
    body: "RunSupervisor tracks every background run, cancels cleanly on shutdown, and surfaces failures with structured logs and request IDs.",
  },
  {
    title: "Sandboxed tools, safely",
    body: "No raw eval. Code executes in an isolated subprocess with timeouts. Condition nodes use an AST allowlist instead of arbitrary Python.",
  },
  {
    title: "Auth + ownership baked in",
    body: "JWT auth on every mutating endpoint, owner-scoped reads, and an upgrade path to RBAC + audit logs in v1.3.",
  },
];

function WhyUs() {
  return (
    <section className="bg-gray-950 text-white">
      <div className="max-w-6xl mx-auto px-6 py-24">
        <div className="text-center mb-16">
          <h2 className="text-4xl md:text-5xl font-bold mb-4">
            Why teams pick DClaw Agent
          </h2>
          <p className="text-lg text-gray-300 max-w-2xl mx-auto">
            LangChain is a library. Dify is a SaaS. We are a platform you can
            actually own.
          </p>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {WHY.map((w) => (
            <div
              key={w.title}
              className="p-6 bg-gray-900/60 border border-gray-800 rounded-2xl"
            >
              <h3 className="text-lg font-semibold text-white mb-2">
                {w.title}
              </h3>
              <p className="text-sm text-gray-400 leading-relaxed">{w.body}</p>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}

function FinalCta() {
  return (
    <section className="bg-purple-700 text-white">
      <div className="max-w-4xl mx-auto px-6 py-20 text-center">
        <h2 className="text-4xl md:text-5xl font-bold mb-4">
          Ship your first agent today
        </h2>
        <p className="text-lg text-purple-100 max-w-xl mx-auto mb-8">
          No credit card, no install. Sign up, drop a few nodes on the canvas,
          and watch it run.
        </p>
        <div className="flex items-center justify-center gap-3 flex-wrap">
          <Link
            href="/register"
            className="px-6 py-3 rounded-lg bg-white text-purple-800 font-medium hover:bg-gray-100 transition"
          >
            Create your account
          </Link>
          <Link
            href="/login"
            className="px-6 py-3 rounded-lg border border-white/30 text-white hover:bg-white/10 transition"
          >
            Already a member? Sign in
          </Link>
        </div>
      </div>
    </section>
  );
}

function Footer() {
  return (
    <footer className="bg-white border-t border-gray-100">
      <div className="max-w-6xl mx-auto px-6 py-10 flex flex-col md:flex-row items-center justify-between gap-4 text-sm text-gray-500">
        <div>
          © {new Date().getFullYear()} DClaw Agent. Built on the DClaw Stack.
        </div>
        <div className="flex items-center gap-4">
          <Link href="/marketplace" className="hover:text-purple-700">
            Marketplace
          </Link>
          <a
            href="https://github.com/dclawstack/dclaw-agent"
            target="_blank"
            rel="noreferrer"
            className="hover:text-purple-700"
          >
            GitHub
          </a>
          <Link href="/login" className="hover:text-purple-700">
            Sign in
          </Link>
        </div>
      </div>
    </footer>
  );
}

/* -------------------------------------------------------------- Dashboard */

function Dashboard({ name }: { name: string }) {
  return (
    <main className="p-8 max-w-5xl mx-auto">
      <h1 className="text-3xl font-bold text-purple-700 mb-1">
        Welcome back, {name}
      </h1>
      <p className="text-lg text-gray-600 mb-8">Jump back into your work.</p>
      {/* Demo seed/clear panel — remove this line + the import to drop the feature. */}
      <div className="mb-6 -mx-8">
        <DemoControls />
      </div>
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <DashboardCard href="/agents" title="My Agents" desc="View and manage your agents" />
        <DashboardCard href="/builder" title="Agent Builder" desc="Create agents on a visual canvas" />
        <DashboardCard href="/marketplace" title="Marketplace" desc="Discover public agents" />
        <DashboardCard href="/runs" title="Run History" desc="Review execution logs" />
        <DashboardCard href="/tools" title="Tool Marketplace" desc="Browse and install tools for your agents" />
        <DashboardCard href="/teams" title="Agent Teams" desc="Orchestrate multi-agent workflows" />
        <DashboardCard href="/memory" title="Memory Inspector" desc="Manage long-term agent memories" />
      </div>
    </main>
  );
}

function DashboardCard({
  href,
  title,
  desc,
}: {
  href: string;
  title: string;
  desc: string;
}) {
  return (
    <Link
      href={href}
      className="block p-6 bg-white rounded-xl shadow hover:shadow-md transition border border-gray-100"
    >
      <h2 className="text-xl font-semibold mb-1">{title}</h2>
      <p className="text-gray-500">{desc}</p>
    </Link>
  );
}
