"use server";

import { revalidatePath } from "next/cache";
import { and, eq, sql } from "drizzle-orm";
import { getDb } from "@/lib/db";
import {
  agentRatings,
  apiKeys,
  builderAgents,
  marketplaceInstalls,
} from "@/lib/db/schema";
import { getCurrentOrg } from "@/lib/auth";
import { starterGraph, type AgentGraph } from "@/lib/builder/types";
import { runAgentGraph } from "@/lib/builder/engine";
import { generateKey } from "@/lib/apikey";

export async function createAgent(name: string) {
  const org = await getCurrentOrg();
  const [a] = await getDb()
    .insert(builderAgents)
    .values({ orgId: org.id, name: name || "Untitled agent", graph: starterGraph() })
    .returning();
  revalidatePath("/builder");
  return a.id;
}

export async function saveGraph(id: string, graph: AgentGraph) {
  const org = await getCurrentOrg();
  await getDb()
    .update(builderAgents)
    .set({ graph, updatedAt: new Date() })
    .where(and(eq(builderAgents.id, id), eq(builderAgents.orgId, org.id)));
  revalidatePath(`/builder/${id}`);
}

export async function updateAgentMeta(id: string, meta: { name?: string; description?: string; category?: string }) {
  const org = await getCurrentOrg();
  await getDb()
    .update(builderAgents)
    .set({ ...meta, updatedAt: new Date() })
    .where(and(eq(builderAgents.id, id), eq(builderAgents.orgId, org.id)));
  revalidatePath(`/builder/${id}`);
}

export async function deleteAgent(id: string) {
  const org = await getCurrentOrg();
  await getDb().delete(builderAgents).where(and(eq(builderAgents.id, id), eq(builderAgents.orgId, org.id)));
  revalidatePath("/builder");
}

export async function runBuilderAgent(id: string, input: Record<string, unknown>) {
  const org = await getCurrentOrg();
  const res = await runAgentGraph(id, input, { orgId: org.id, source: "ui" });
  revalidatePath(`/builder/${id}`);
  return res;
}

export async function setAgentVisibility(id: string, publish: boolean) {
  const org = await getCurrentOrg();
  await getDb()
    .update(builderAgents)
    .set({
      status: publish ? "published" : "draft",
      visibility: publish ? "public" : "private",
      updatedAt: new Date(),
    })
    .where(and(eq(builderAgents.id, id), eq(builderAgents.orgId, org.id)));
  revalidatePath(`/builder/${id}`);
  revalidatePath("/marketplace");
}

/** Clone a public marketplace agent into the current org. */
export async function installAgent(sourceId: string) {
  const org = await getCurrentOrg();
  const db = getDb();
  const src = await db.query.builderAgents.findFirst({ where: eq(builderAgents.id, sourceId) });
  if (!src || src.visibility !== "public") throw new Error("Agent not available to install");
  const [clone] = await db
    .insert(builderAgents)
    .values({
      orgId: org.id,
      name: `${src.name} (installed)`,
      description: src.description,
      category: src.category,
      graph: src.graph as AgentGraph,
      forkedFrom: src.id,
    })
    .returning();
  await db.insert(marketplaceInstalls).values({ orgId: org.id, sourceAgentId: src.id, clonedAgentId: clone.id });
  await db.update(builderAgents).set({ installCount: sql`${builderAgents.installCount} + 1` }).where(eq(builderAgents.id, src.id));
  revalidatePath("/marketplace");
  revalidatePath("/builder");
  return clone.id;
}

export async function rateAgent(agentId: string, stars: number, review?: string) {
  const org = await getCurrentOrg();
  const db = getDb();
  const s = Math.max(1, Math.min(5, Math.round(stars)));
  await db.insert(agentRatings).values({ agentId, orgId: org.id, stars: s, review: review || null });
  await db
    .update(builderAgents)
    .set({ ratingSum: sql`${builderAgents.ratingSum} + ${s}`, ratingCount: sql`${builderAgents.ratingCount} + 1` })
    .where(eq(builderAgents.id, agentId));
  revalidatePath(`/marketplace/${agentId}`);
}

/** Create an API key — returns the plaintext ONCE. */
export async function createApiKey(name: string) {
  const org = await getCurrentOrg();
  const { full, prefix, hash } = generateKey();
  await getDb().insert(apiKeys).values({ orgId: org.id, name: name || "default", prefix, keyHash: hash });
  revalidatePath("/settings/api");
  return full;
}

export async function revokeApiKey(id: string) {
  const org = await getCurrentOrg();
  await getDb().delete(apiKeys).where(and(eq(apiKeys.id, id), eq(apiKeys.orgId, org.id)));
  revalidatePath("/settings/api");
}
