import { createHash, randomBytes } from "node:crypto";
import { getDb } from "@/lib/db";
import { apiKeys } from "@/lib/db/schema";
import { eq } from "drizzle-orm";

const PREFIX = "rk_live_";

export function hashKey(key: string): string {
  return createHash("sha256").update(key).digest("hex");
}

/** Generate a new API key. The plaintext is returned ONCE; only the hash is stored. */
export function generateKey(): { full: string; prefix: string; hash: string } {
  const secret = randomBytes(24).toString("base64url");
  const full = `${PREFIX}${secret}`;
  return { full, prefix: full.slice(0, 12), hash: hashKey(full) };
}

/** Resolve an API key to its org id, or null. Updates last_used_at. */
export async function authenticateApiKey(authHeader: string | null): Promise<string | null> {
  if (!authHeader) return null;
  const token = authHeader.replace(/^Bearer\s+/i, "").trim();
  if (!token.startsWith(PREFIX)) return null;
  const row = await getDb().query.apiKeys.findFirst({ where: eq(apiKeys.keyHash, hashKey(token)) });
  if (!row) return null;
  await getDb().update(apiKeys).set({ lastUsedAt: new Date() }).where(eq(apiKeys.id, row.id));
  return row.orgId;
}
