"use client";

import { useState, useTransition } from "react";
import { Loader2, FlaskConical } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle, Stat } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { runEvals } from "@/app/actions";
import { formatUsd, pct } from "@/lib/utils";

interface Outcome {
  caseId: string;
  subject: string;
  passed: boolean;
  score: number;
  costUsd: number;
  predictedAction: string | null;
  rationale: string;
}
interface SuiteResult {
  batchId: string;
  passed: number;
  total: number;
  passRate: number;
  costUsd: number;
  outcomes: Outcome[];
}

export function RunEvalsButton() {
  const [pending, startTransition] = useTransition();
  const [result, setResult] = useState<SuiteResult | null>(null);
  const [error, setError] = useState<string | null>(null);

  function handleRun() {
    setError(null);
    startTransition(async () => {
      try {
        const r = await runEvals();
        setResult(r);
      } catch (e) {
        setError(e instanceof Error ? e.message : "Eval run failed");
      }
    });
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-3">
        <Button onClick={handleRun} disabled={pending}>
          {pending ? (
            <Loader2 className="h-4 w-4 animate-spin" />
          ) : (
            <FlaskConical className="h-4 w-4" />
          )}
          {pending ? "Running suite…" : "Run eval suite"}
        </Button>
        <span className="text-xs text-muted">
          Runs the real agent on every golden case — costs tokens, takes ~30s.
        </span>
      </div>

      {error ? (
        <Card>
          <CardContent className="py-4 text-sm text-danger">{error}</CardContent>
        </Card>
      ) : null}

      {result ? (
        <>
          <div className="grid grid-cols-3 gap-4">
            <Stat
              label="Pass rate"
              value={pct(result.passRate)}
              sub={`${result.passed} / ${result.total} cases`}
            />
            <Stat label="Total cost" value={formatUsd(result.costUsd)} />
            <Stat label="Cases" value={result.total} sub="golden suite" />
          </div>

          <Card>
            <CardHeader>
              <CardTitle>Per-case results</CardTitle>
            </CardHeader>
            <CardContent className="px-0 pt-0">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-border text-left text-xs uppercase tracking-wide text-muted">
                    <th className="px-5 py-2 font-medium">Subject</th>
                    <th className="px-5 py-2 font-medium">Result</th>
                    <th className="px-5 py-2 font-medium">Score</th>
                    <th className="px-5 py-2 font-medium">Predicted</th>
                    <th className="px-5 py-2 font-medium">Rationale</th>
                  </tr>
                </thead>
                <tbody>
                  {result.outcomes.map((o) => (
                    <tr
                      key={o.caseId}
                      className="border-b border-border/50 align-top last:border-0"
                    >
                      <td className="px-5 py-3 font-medium text-fg">
                        {o.subject}
                      </td>
                      <td className="px-5 py-3">
                        <Badge tone={o.passed ? "success" : "danger"}>
                          {o.passed ? "PASS" : "FAIL"}
                        </Badge>
                      </td>
                      <td className="px-5 py-3 text-muted">
                        {o.score.toFixed(2)}
                      </td>
                      <td className="px-5 py-3 capitalize text-muted">
                        {o.predictedAction ?? "—"}
                      </td>
                      <td className="px-5 py-3 text-xs text-muted">
                        {o.rationale}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </CardContent>
          </Card>
        </>
      ) : null}
    </div>
  );
}
