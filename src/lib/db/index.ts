import { neon } from "@neondatabase/serverless";
import { drizzle } from "drizzle-orm/neon-http";
import * as schema from "./schema";
import { env } from "@/lib/env";

/**
 * Serverless Neon client over HTTP — one round trip per query, no pooling
 * required, ideal for Vercel functions. For multi-statement transactions we
 * use the same client (Neon's HTTP driver batches within a request).
 */
let _db: ReturnType<typeof drizzle<typeof schema>> | null = null;

export function getDb() {
  if (!_db) {
    const sql = neon(env.databaseUrl());
    _db = drizzle(sql, { schema });
  }
  return _db;
}

// Convenience proxy so callers can `import { db }` and use it directly.
export const db = new Proxy({} as ReturnType<typeof getDb>, {
  get(_t, prop) {
    // @ts-expect-error dynamic forward
    return getDb()[prop];
  },
});

export { schema };
