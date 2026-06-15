"use server";

import { revalidatePath } from "next/cache";
import { eq, and } from "drizzle-orm";
import { getDb } from "@/lib/db";
import {
  escalations,
  knowledgeArticles,
  ticketMessages,
  tickets,
} from "@/lib/db/schema";
import { resolveTicket } from "@/lib/agent/resolve";
import { runEvalSuite } from "@/lib/evals/suite";
import { evalSuites } from "@/lib/db/schema";
import { getCurrentOrg } from "@/lib/auth";
import { listTickets } from "@/lib/queries";

/** Run the resolution agent on a single ticket. */
export async function runAgent(ticketId: string) {
  const result = await resolveTicket(ticketId);
  revalidatePath(`/dashboard/tickets/${ticketId}`);
  revalidatePath("/dashboard");
  revalidatePath("/dashboard/escalations");
  return result;
}

/** The "watch it resolve" demo: run the agent across all currently-open tickets. */
export async function runAgentOnAllOpen() {
  const org = await getCurrentOrg();
  const open = await listTickets(org.id, "open");
  let resolved = 0;
  let escalated = 0;
  for (const t of open) {
    try {
      const r = await resolveTicket(t.id);
      r.action === "resolved" ? resolved++ : escalated++;
    } catch {
      // leave ticket open; surfaced in UI
    }
  }
  revalidatePath("/dashboard");
  revalidatePath("/dashboard/tickets");
  revalidatePath("/dashboard/escalations");
  return { resolved, escalated, total: open.length };
}

/** Human approves/edits an escalation and sends the final reply. */
export async function sendEscalation(escalationId: string, finalReply: string) {
  const db = getDb();
  const esc = await db.query.escalations.findFirst({ where: eq(escalations.id, escalationId) });
  if (!esc) throw new Error("Escalation not found");
  await db.insert(ticketMessages).values({ ticketId: esc.ticketId, role: "agent", body: finalReply });
  await db.update(tickets).set({ status: "resolved", updatedAt: new Date() }).where(eq(tickets.id, esc.ticketId));
  await db
    .update(escalations)
    .set({ status: "resolved", humanResponse: finalReply, resolvedAt: new Date() })
    .where(eq(escalations.id, escalationId));
  revalidatePath("/dashboard/escalations");
  revalidatePath("/dashboard");
}

/** Run the org's first eval suite and return the result. */
export async function runEvals() {
  const org = await getCurrentOrg();
  const suite = await getDb().query.evalSuites.findFirst({ where: eq(evalSuites.orgId, org.id) });
  if (!suite) throw new Error("No eval suite found. Seed the database first.");
  const result = await runEvalSuite(suite.id);
  revalidatePath("/dashboard/evals");
  return result;
}

export async function createArticle(input: { title: string; body: string; url?: string }) {
  const org = await getCurrentOrg();
  await getDb().insert(knowledgeArticles).values({
    orgId: org.id,
    title: input.title,
    body: input.body,
    url: input.url || null,
  });
  revalidatePath("/dashboard/knowledge");
}

export async function updateArticle(id: string, input: { title: string; body: string; url?: string }) {
  const org = await getCurrentOrg();
  await getDb()
    .update(knowledgeArticles)
    .set({ title: input.title, body: input.body, url: input.url || null, updatedAt: new Date() })
    .where(and(eq(knowledgeArticles.id, id), eq(knowledgeArticles.orgId, org.id)));
  revalidatePath("/dashboard/knowledge");
}

export async function deleteArticle(id: string) {
  const org = await getCurrentOrg();
  await getDb()
    .delete(knowledgeArticles)
    .where(and(eq(knowledgeArticles.id, id), eq(knowledgeArticles.orgId, org.id)));
  revalidatePath("/dashboard/knowledge");
}
