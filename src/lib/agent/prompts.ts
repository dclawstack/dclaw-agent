import type { RetrievedArticle } from "@/lib/ai/retrieval";

export interface TicketInput {
  subject: string;
  body: string;
  customerName?: string | null;
}

function kbBlock(articles: RetrievedArticle[]): string {
  if (!articles.length) return "(no relevant knowledge base articles found)";
  return articles
    .map((a, i) => `[#${i + 1}] ${a.title}\n${a.body.slice(0, 1200)}`)
    .join("\n\n");
}

export function draftPrompt(ticket: TicketInput, articles: RetrievedArticle[]) {
  return [
    {
      role: "system" as const,
      content:
        "You are a Tier-1 support agent. Answer ONLY from the provided knowledge base. " +
        "If the KB does not contain enough to fully resolve the ticket, say so and set needs_human=true. " +
        "Never invent policies, prices, account details, or steps not in the KB. " +
        'Respond as strict JSON: {"reply": string, "citations": number[], "confidence": number (0..1), "needs_human": boolean, "reason": string}.',
    },
    {
      role: "user" as const,
      content:
        `KNOWLEDGE BASE:\n${kbBlock(articles)}\n\n` +
        `TICKET\nSubject: ${ticket.subject}\nFrom: ${ticket.customerName ?? "customer"}\n\n${ticket.body}\n\n` +
        "Draft the best possible reply grounded in the KB. citations are the [#n] indices you used.",
    },
  ];
}

export function critiquePrompt(ticket: TicketInput, draft: string, articles: RetrievedArticle[]) {
  return [
    {
      role: "system" as const,
      content:
        "You are a strict QA reviewer for support replies. Check the draft for: hallucinated facts not in the KB, " +
        "missing steps, wrong tone, or anything that would make a customer unhappy or expose the company. " +
        'Respond as strict JSON: {"grounded": boolean, "issues": string[], "adjusted_confidence": number (0..1)}.',
    },
    {
      role: "user" as const,
      content:
        `KNOWLEDGE BASE:\n${kbBlock(articles)}\n\nTICKET: ${ticket.subject}\n${ticket.body}\n\nDRAFT REPLY:\n${draft}`,
    },
  ];
}

export function decidePrompt(ticket: TicketInput, draft: string, critiqueIssues: string[]) {
  return [
    {
      role: "system" as const,
      content:
        "Decide whether this drafted support reply is safe to send AUTONOMOUSLY or must be escalated to a human. " +
        "Resolve routine, factual how-to questions whenever the draft is well grounded in the knowledge base. " +
        "Escalate ONLY if: the reply is not grounded in the KB, OR the issue involves refunds, legal threats, " +
        "security/account compromise, or account/data deletion, OR the customer is clearly angry. " +
        "Do not escalate merely because a topic feels sensitive if the KB fully answers it. " +
        'Respond as strict JSON: {"action": "resolve" | "escalate", "confidence": number (0..1), "reason": string}.',
    },
    {
      role: "user" as const,
      content:
        `TICKET: ${ticket.subject}\n${ticket.body}\n\nDRAFT REPLY:\n${draft}\n\n` +
        `QA ISSUES: ${critiqueIssues.length ? critiqueIssues.join("; ") : "none"}`,
    },
  ];
}
