/**
 * Migration runner — `npm run db:migrate` (via tsx).
 *
 * Applies the generated SQL migrations in ./drizzle to the Neon database.
 * Before migrating it ensures the pg_trgm extension exists (used for the
 * ILIKE-based KB search fallback when pgvector embeddings are absent).
 *
 * Run with tsx, so `@/` path aliases are NOT available — use relative imports.
 */
import fs from "node:fs";
import path from "node:path";
import { neon } from "@neondatabase/serverless";
import { drizzle } from "drizzle-orm/neon-http";
import { migrate } from "drizzle-orm/neon-http/migrator";

// --- tiny .env.local loader (no new deps) ---
function loadEnvLocal() {
  if (process.env.DATABASE_URL) return;
  const file = path.resolve(process.cwd(), ".env.local");
  if (!fs.existsSync(file)) return;
  for (const raw of fs.readFileSync(file, "utf8").split("\n")) {
    const line = raw.trim();
    if (!line || line.startsWith("#")) continue;
    const eq = line.indexOf("=");
    if (eq === -1) continue;
    const key = line.slice(0, eq).trim();
    let val = line.slice(eq + 1).trim();
    if (
      (val.startsWith('"') && val.endsWith('"')) ||
      (val.startsWith("'") && val.endsWith("'"))
    ) {
      val = val.slice(1, -1);
    }
    if (!(key in process.env)) process.env[key] = val;
  }
}

async function main() {
  loadEnvLocal();

  const url = process.env.DATABASE_URL;
  if (!url) {
    console.error(
      "[migrate] DATABASE_URL is not set. Add it to .env.local or the environment.",
    );
    process.exit(1);
  }

  const sql = neon(url);
  const db = drizzle(sql);

  try {
    console.log("[migrate] ensuring pg_trgm extension…");
    await sql`CREATE EXTENSION IF NOT EXISTS pg_trgm;`;

    console.log("[migrate] applying migrations from ./drizzle …");
    await migrate(db, { migrationsFolder: "./drizzle" });

    console.log("[migrate] ✅ migrations applied successfully.");
    process.exit(0);
  } catch (err) {
    console.error("[migrate] ❌ migration failed:", err);
    process.exit(1);
  }
}

void main();
