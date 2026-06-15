import { getDb } from "@/lib/db";
import {
  agentRuns,
  escalations,
  knowledgeArticles,
  ticketMessages,
  tickets,
} from "@/lib/db/schema";
import { and, desc, eq, sql } from "drizzle-orm";

export interface DashboardMetrics {
  total: number;
  resolved: number;
  escalated: number;
  open: number;
  resolutionRate: number; // resolved / handled
  escalationRate: number;
  totalCost: number;
  avgCostPerRun: number;
  totalTokens: number;
  avgLatencyMs: number;
  runCount: number;
}

export async function dashboardMetrics(orgId: string): Promise<DashboardMetrics> {
  const db = getDb();

  const [tk] = await db
    .select({
      total: sql<number>`count(*)::int`,
      resolved: sql<number>`count(*) filter (where status = 'resolved')::int`,
      escalated: sql<number>`count(*) filter (where status = 'escalated')::int`,
      open: sql<number>`count(*) filter (where status in ('open','in_progress'))::int`,
    })
    .from(tickets)
    .where(eq(tickets.orgId, orgId));

  const [rn] = await db
    .select({
      runCount: sql<number>`count(*)::int`,
      totalCost: sql<number>`coalesce(sum(cost_usd),0)::float`,
      totalTokens: sql<number>`coalesce(sum(input_tokens + output_tokens),0)::int`,
      avgLatency: sql<number>`coalesce(avg(latency_ms),0)::float`,
    })
    .from(agentRuns)
    .where(and(eq(agentRuns.orgId, orgId), sql`status in ('resolved','escalated')`));

  const handled = (tk?.resolved ?? 0) + (tk?.escalated ?? 0);
  return {
    total: tk?.total ?? 0,
    resolved: tk?.resolved ?? 0,
    escalated: tk?.escalated ?? 0,
    open: tk?.open ?? 0,
    resolutionRate: handled ? (tk!.resolved ?? 0) / handled : 0,
    escalationRate: handled ? (tk!.escalated ?? 0) / handled : 0,
    totalCost: rn?.totalCost ?? 0,
    avgCostPerRun: rn?.runCount ? (rn.totalCost ?? 0) / rn.runCount : 0,
    totalTokens: rn?.totalTokens ?? 0,
    avgLatencyMs: rn?.avgLatency ?? 0,
    runCount: rn?.runCount ?? 0,
  };
}

export async function listTickets(orgId: string, status?: string) {
  const db = getDb();
  const where = status
    ? and(eq(tickets.orgId, orgId), eq(tickets.status, status as never))
    : eq(tickets.orgId, orgId);
  return db.select().from(tickets).where(where).orderBy(desc(tickets.createdAt)).limit(200);
}

export async function getTicketWithDetail(ticketId: string) {
  const db = getDb();
  const ticket = await db.query.tickets.findFirst({ where: eq(tickets.id, ticketId) });
  if (!ticket) return null;
  const messages = await db
    .select()
    .from(ticketMessages)
    .where(eq(ticketMessages.ticketId, ticketId))
    .orderBy(ticketMessages.createdAt);
  const runs = await db.query.agentRuns.findMany({
    where: eq(agentRuns.ticketId, ticketId),
    orderBy: desc(agentRuns.createdAt),
    with: { steps: { orderBy: (s, { asc }) => asc(s.idx) } },
  });
  return { ticket, messages, runs };
}

export async function listEscalations(orgId: string) {
  const db = getDb();
  return db
    .select({
      id: escalations.id,
      reason: escalations.reason,
      draftReply: escalations.draftReply,
      status: escalations.status,
      createdAt: escalations.createdAt,
      ticketId: tickets.id,
      subject: tickets.subject,
      body: tickets.body,
      customerName: tickets.customerName,
    })
    .from(escalations)
    .innerJoin(tickets, eq(escalations.ticketId, tickets.id))
    .where(and(eq(tickets.orgId, orgId), eq(escalations.status, "pending")))
    .orderBy(desc(escalations.createdAt));
}

export async function listArticles(orgId: string) {
  return getDb()
    .select()
    .from(knowledgeArticles)
    .where(eq(knowledgeArticles.orgId, orgId))
    .orderBy(desc(knowledgeArticles.updatedAt));
}

export async function recentRuns(orgId: string, limit = 10) {
  return getDb()
    .select({
      id: agentRuns.id,
      status: agentRuns.status,
      confidence: agentRuns.confidence,
      costUsd: agentRuns.costUsd,
      createdAt: agentRuns.createdAt,
      ticketId: agentRuns.ticketId,
      subject: tickets.subject,
    })
    .from(agentRuns)
    .innerJoin(tickets, eq(agentRuns.ticketId, tickets.id))
    .where(eq(agentRuns.orgId, orgId))
    .orderBy(desc(agentRuns.createdAt))
    .limit(limit);
}
