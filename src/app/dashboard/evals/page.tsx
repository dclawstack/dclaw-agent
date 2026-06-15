import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { PageHeader } from "@/components/page-header";
import { RunEvalsButton } from "@/components/run-evals-button";

export const dynamic = "force-dynamic";

export default function EvalsPage() {
  return (
    <div>
      <PageHeader
        title="Evals"
        description="The golden suite that gates every change to the agent."
      />

      <Card className="mb-6">
        <CardHeader>
          <CardTitle>About the golden suite</CardTitle>
        </CardHeader>
        <CardContent className="space-y-2 text-sm text-muted">
          <p>
            Each case is a representative support ticket with an expected action
            (resolve or escalate) and a rubric. Running the suite spins up a
            temporary ticket per case, runs the <em>real</em> resolution agent,
            and has an LLM judge score the outcome against the rubric.
          </p>
          <p>
            A high pass rate means the agent generalizes — it resolves what it
            should and escalates what it shouldn’t. This is the regression net:
            run it before shipping any prompt, model, or threshold change.
          </p>
        </CardContent>
      </Card>

      <RunEvalsButton />
    </div>
  );
}
