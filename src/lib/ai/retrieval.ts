import { getDb } from "@/lib/db";
import { sql } from "drizzle-orm";

export interface RetrievedArticle {
  id: string;
  title: string;
  body: string;
  url: string | null;
  rank: number;
}

/**
 * Retrieve the most relevant knowledge-base articles for a ticket using
 * Postgres full-text search (ts_rank over title+body). This keeps OpenRouter
 * the ONLY external AI dependency — no embeddings provider needed — while still
 * giving the agent grounded context. (pgvector semantic search is a later
 * upgrade; the interface here stays the same.)
 */
export async function retrieve(
  orgId: string,
  query: string,
  k = 5,
): Promise<RetrievedArticle[]> {
  const db = getDb();
  const cleaned = query.replace(/\s+/g, " ").trim().slice(0, 2000);

  const rows = (await db.execute(sql`
    SELECT id, title, body, url,
           ts_rank(
             to_tsvector('english', title || ' ' || body),
             plainto_tsquery('english', ${cleaned})
           ) AS rank
    FROM knowledge_articles
    WHERE org_id = ${orgId}
      AND to_tsvector('english', title || ' ' || body)
          @@ plainto_tsquery('english', ${cleaned})
    ORDER BY rank DESC
    LIMIT ${k}
  `)) as unknown as { rows: RetrievedArticle[] };

  const hits = rows.rows ?? (rows as unknown as RetrievedArticle[]);
  if (hits.length > 0) return hits;

  // Fallback: ILIKE on the longest tokens, then most-recent articles.
  const terms = cleaned
    .split(/\W+/)
    .filter((t) => t.length > 3)
    .slice(0, 6);
  if (terms.length) {
    const pattern = `%${terms.join("%")}%`;
    const fb = (await db.execute(sql`
      SELECT id, title, body, url, 0::float AS rank
      FROM knowledge_articles
      WHERE org_id = ${orgId} AND (title ILIKE ${pattern} OR body ILIKE ${pattern})
      ORDER BY updated_at DESC
      LIMIT ${k}
    `)) as unknown as { rows: RetrievedArticle[] };
    const fbHits = fb.rows ?? (fb as unknown as RetrievedArticle[]);
    if (fbHits.length) return fbHits;
  }

  const recent = (await db.execute(sql`
    SELECT id, title, body, url, 0::float AS rank
    FROM knowledge_articles
    WHERE org_id = ${orgId}
    ORDER BY updated_at DESC
    LIMIT ${k}
  `)) as unknown as { rows: RetrievedArticle[] };
  return recent.rows ?? (recent as unknown as RetrievedArticle[]);
}
