import { getDb } from "@/lib/db";
import {
  agentRatings,
  apiKeys,
  builderAgents,
  builderExecutions,
} from "@/lib/db/schema";
import { and, desc, eq, ne, sql } from "drizzle-orm";

export async function listAgents(orgId: string) {
  return getDb()
    .select()
    .from(builderAgents)
    .where(eq(builderAgents.orgId, orgId))
    .orderBy(desc(builderAgents.updatedAt));
}

export async function getAgent(id: string) {
  return getDb().query.builderAgents.findFirst({ where: eq(builderAgents.id, id) });
}

export async function getAgentWithExecutions(id: string) {
  const agent = await getAgent(id);
  if (!agent) return null;
  const executions = await getDb()
    .select()
    .from(builderExecutions)
    .where(eq(builderExecutions.agentId, id))
    .orderBy(desc(builderExecutions.createdAt))
    .limit(20);
  return { agent, executions };
}

export async function getExecutionWithSteps(executionId: string) {
  return getDb().query.builderExecutions.findFirst({
    where: eq(builderExecutions.id, executionId),
    with: { steps: { orderBy: (s, { asc }) => asc(s.idx) } },
  });
}

/** Public marketplace listing — published+public agents from any org. */
export async function listMarketplace(orgId: string) {
  return getDb()
    .select()
    .from(builderAgents)
    .where(
      and(
        eq(builderAgents.status, "published"),
        eq(builderAgents.visibility, "public"),
        // don't list the viewer's own agents as "installable from marketplace"
        ne(builderAgents.orgId, orgId),
      ),
    )
    .orderBy(desc(builderAgents.installCount));
}

export async function getPublicAgent(id: string) {
  const agent = await getDb().query.builderAgents.findFirst({ where: eq(builderAgents.id, id) });
  if (!agent) return null;
  const reviews = await getDb()
    .select()
    .from(agentRatings)
    .where(eq(agentRatings.agentId, id))
    .orderBy(desc(agentRatings.createdAt))
    .limit(20);
  return { agent, reviews };
}

export async function listApiKeys(orgId: string) {
  return getDb()
    .select({
      id: apiKeys.id,
      name: apiKeys.name,
      prefix: apiKeys.prefix,
      lastUsedAt: apiKeys.lastUsedAt,
      createdAt: apiKeys.createdAt,
    })
    .from(apiKeys)
    .where(eq(apiKeys.orgId, orgId))
    .orderBy(desc(apiKeys.createdAt));
}

export async function platformStats(orgId: string) {
  const [a] = await getDb()
    .select({
      agents: sql<number>`count(*)::int`,
      published: sql<number>`count(*) filter (where status='published')::int`,
    })
    .from(builderAgents)
    .where(eq(builderAgents.orgId, orgId));
  const [e] = await getDb()
    .select({
      runs: sql<number>`count(*)::int`,
      cost: sql<number>`coalesce(sum(cost_usd),0)::float`,
    })
    .from(builderExecutions)
    .where(eq(builderExecutions.orgId, orgId));
  return { agents: a?.agents ?? 0, published: a?.published ?? 0, runs: e?.runs ?? 0, cost: e?.cost ?? 0 };
}
