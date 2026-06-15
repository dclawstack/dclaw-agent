/**
 * Eval harness CLI — `npm run eval` (via tsx).
 * Thin wrapper around `runEvalSuite` in ./suite (which is side-effect-free and
 * also used by the server action / API route). Relative imports only here so
 * the `@/` alias isn't required at the CLI entrypoint.
 */
import fs from "node:fs";
import path from "node:path";

// tiny .env.local loader (no new deps), must run before importing modules that read env.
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
    if ((val.startsWith('"') && val.endsWith('"')) || (val.startsWith("'") && val.endsWith("'"))) {
      val = val.slice(1, -1);
    }
    if (!(key in process.env)) process.env[key] = val;
  }
}
loadEnvLocal();

import { eq } from "drizzle-orm";
import { getDb } from "../db";
import { evalSuites } from "../db/schema";
import { runEvalSuite } from "./suite";

async function main() {
  if (!process.env.DATABASE_URL) {
    console.error("[eval] DATABASE_URL is not set. Add it to .env.local.");
    process.exit(1);
  }
  const db = getDb();
  const org = await db.query.organizations.findFirst();
  if (!org) {
    console.error("[eval] No organization found. Seed the database first.");
    process.exit(1);
  }
  const suites = await db.select().from(evalSuites).where(eq(evalSuites.orgId, org.id));
  if (suites.length === 0) {
    console.error(`[eval] No eval suites for org "${org.name}".`);
    process.exit(1);
  }

  let gPassed = 0, gTotal = 0, gCost = 0, gScore = 0;
  for (const suite of suites) {
    console.log(`\n=== Suite: ${suite.name} ===`);
    const res = await runEvalSuite(suite.id);
    for (const o of res.outcomes) {
      console.log(`  [${o.passed ? "PASS" : "FAIL"}] ${o.score.toFixed(2)}  $${o.costUsd.toFixed(4)}  ${o.predictedAction ?? "-"}  ${o.subject}`);
    }
    const avg = res.total ? res.outcomes.reduce((n, o) => n + o.score, 0) / res.total : 0;
    console.log(`  -- ${res.passed}/${res.total} passed (${(res.passRate * 100).toFixed(1)}%)  avgScore=${avg.toFixed(2)}  cost=$${res.costUsd.toFixed(4)}`);
    gPassed += res.passed; gTotal += res.total; gCost += res.costUsd;
    gScore += res.outcomes.reduce((n, o) => n + o.score, 0);
  }
  console.log("\n========== SUMMARY ==========");
  console.log(`  pass rate : ${gPassed}/${gTotal} (${(gTotal ? (gPassed / gTotal) * 100 : 0).toFixed(1)}%)`);
  console.log(`  avg score : ${(gTotal ? gScore / gTotal : 0).toFixed(2)}`);
  console.log(`  total cost: $${gCost.toFixed(4)}`);
  process.exit(0);
}

void main();
