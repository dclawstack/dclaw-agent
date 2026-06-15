import Link from "next/link";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";

export default function Landing() {
  return (
    <main className="mx-auto max-w-5xl px-6 py-24">
      <Badge tone="brand">AI Support Agent</Badge>
      <h1 className="mt-6 text-5xl font-semibold tracking-tight">
        Resolve your Tier-1 tickets.
        <br />
        <span className="text-brand">Autonomously.</span>
      </h1>
      <p className="mt-6 max-w-2xl text-lg text-muted">
        Connect your inbox. Resolve drafts, self-critiques, and a multi-model
        consensus decides whether to send or escalate — resolving the routine
        ~90% and handing humans only what truly needs them. Every reply ships
        with a full trace, confidence score, and token cost.
      </p>
      <div className="mt-8 flex gap-3">
        <Link href="/dashboard">
          <Button size="lg">Open the console</Button>
        </Link>
        <Link href="/build">
          <Button size="lg" variant="outline">
            See build progress
          </Button>
        </Link>
      </div>

      <div className="mt-20 grid gap-4 sm:grid-cols-3">
        {[
          ["Confidence-gated", "Sends only above your threshold; escalates the rest with a ready draft."],
          ["Token-efficient", "Cheapest model that clears the bar; consensus only on the decision that matters."],
          ["Fully traced", "Every retrieve, draft, critique, and vote — with cost — is inspectable."],
        ].map(([t, d]) => (
          <div key={t} className="card p-5">
            <div className="font-medium">{t}</div>
            <div className="mt-2 text-sm text-muted">{d}</div>
          </div>
        ))}
      </div>
    </main>
  );
}
