import { getCurrentOrg } from "@/lib/auth";
import { listApiKeys } from "@/lib/builder/queries";
import { ApiKeys } from "@/components/settings/api-keys";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

export const dynamic = "force-dynamic";

export default async function ApiSettingsPage() {
  const org = await getCurrentOrg();
  const keys = await listApiKeys(org.id);

  return (
    <div className="space-y-8">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">API &amp; SDK</h1>
        <p className="mt-1 text-sm text-muted">
          Run your builder agents programmatically. Authenticate with a bearer token.
        </p>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>API keys</CardTitle>
        </CardHeader>
        <CardContent>
          <ApiKeys keys={keys} />
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Quickstart</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4 text-sm">
          <div>
            <div className="mb-1 text-muted">TypeScript SDK</div>
            <pre className="overflow-x-auto rounded-[var(--radius)] bg-surface-2 p-4 text-xs text-fg">
{`import { ResolveClient } from "resolve-agent-sdk";

const resolve = new ResolveClient({ apiKey: process.env.RESOLVE_API_KEY! });

const { agents } = await resolve.listAgents();
const run = await resolve.runAgent(agents[0].id, { query: "What is our refund policy?" });
console.log(run.output, run.costUsd);`}
            </pre>
          </div>
          <div>
            <div className="mb-1 text-muted">REST (curl)</div>
            <pre className="overflow-x-auto rounded-[var(--radius)] bg-surface-2 p-4 text-xs text-fg">
{`# list agents
curl $APP_URL/api/v1/agents -H "Authorization: Bearer $RESOLVE_API_KEY"

# run an agent
curl -X POST $APP_URL/api/v1/agents/AGENT_ID/run \\
  -H "Authorization: Bearer $RESOLVE_API_KEY" \\
  -H "Content-Type: application/json" \\
  -d '{"input": {"query": "hello"}}'`}
            </pre>
          </div>
          <p className="text-xs text-muted">
            Endpoints: <code className="text-fg">GET /api/v1/agents</code> ·{" "}
            <code className="text-fg">POST /api/v1/agents/:id/run</code>. The SDK client lives in{" "}
            <code className="text-fg">sdk/</code> in the repo.
          </p>
        </CardContent>
      </Card>
    </div>
  );
}
