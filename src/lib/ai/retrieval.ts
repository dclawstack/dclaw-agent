import { getDb } from "@/lib/db";
import { sql } from "drizzle-orm";

export interface RetrievedArticle {
  id: string;
  title: string;
  body: string;
  url: string | null;
  rank: number;
}

// Minimal English stopword set — dropping these focuses the query on content words.
const STOP = new Set([
  "the", "a", "an", "and", "or", "but", "is", "are", "was", "were", "be", "been",
  "do", "does", "did", "how", "what", "when", "where", "why", "who", "which", "to",
  "of", "in", "on", "for", "with", "my", "me", "i", "you", "your", "we", "our", "it",
  "this", "that", "can", "could", "would", "should", "will", "please", "help", "need",
  "want", "get", "got", "have", "has", "had", "im", "ive", "am", "at", "as", "from",
  "if", "so", "any", "all", "about", "there", "here", "they", "them", "his", "her",
]);

/**
 * Build a sanitized OR tsquery from free text. plainto_tsquery ANDs every term,
 * so a multi-sentence ticket matches almost nothing; ORing the content words and
 * ranking by relevance surfaces the right articles even on partial overlap.
 */
function toOrQuery(text: string): string {
  const terms = Array.from(
    new Set(
      text
        .toLowerCase()
        .replace(/[^a-z0-9\s]/g, " ")
        .split(/\s+/)
        .filter((w) => w.length > 2 && !STOP.has(w)),
    ),
  ).slice(0, 24);
  return terms.join(" | ");
}

/**
 * Retrieve the most relevant knowledge-base articles for a ticket using Postgres
 * full-text search: title-weighted tsvector (title = A, body = B) ranked against
 * an OR query of the ticket's content words. Keeps OpenRouter the only external
 * AI dependency (no embeddings provider needed). pgvector semantic search is a
 * later upgrade behind this same interface.
 */
export async function retrieve(
  orgId: string,
  query: string,
  k = 5,
): Promise<RetrievedArticle[]> {
  const db = getDb();
  const cleaned = query.replace(/\s+/g, " ").trim().slice(0, 2000);
  const orQuery = toOrQuery(cleaned);

  const unwrap = (r: unknown): RetrievedArticle[] => {
    const rows = (r as { rows?: RetrievedArticle[] }).rows;
    return rows ?? (r as RetrievedArticle[]);
  };

  if (orQuery) {
    const hits = unwrap(
      await db.execute(sql`
        SELECT id, title, body, url,
               ts_rank(
                 setweight(to_tsvector('english', title), 'A') ||
                 setweight(to_tsvector('english', body), 'B'),
                 to_tsquery('english', ${orQuery})
               ) AS rank
        FROM knowledge_articles
        WHERE org_id = ${orgId}
          AND (setweight(to_tsvector('english', title), 'A') ||
               setweight(to_tsvector('english', body), 'B'))
              @@ to_tsquery('english', ${orQuery})
        ORDER BY rank DESC
        LIMIT ${k}
      `),
    );
    if (hits.length) return hits;
  }

  // Fallback: ILIKE on the longest content tokens.
  const terms = cleaned.split(/\W+/).filter((t) => t.length > 3).slice(0, 6);
  if (terms.length) {
    const pattern = `%${terms.join("%")}%`;
    const fb = unwrap(
      await db.execute(sql`
        SELECT id, title, body, url, 0::float AS rank
        FROM knowledge_articles
        WHERE org_id = ${orgId} AND (title ILIKE ${pattern} OR body ILIKE ${pattern})
        ORDER BY updated_at DESC
        LIMIT ${k}
      `),
    );
    if (fb.length) return fb;
  }

  return unwrap(
    await db.execute(sql`
      SELECT id, title, body, url, 0::float AS rank
      FROM knowledge_articles
      WHERE org_id = ${orgId}
      ORDER BY updated_at DESC
      LIMIT ${k}
    `),
  );
}
