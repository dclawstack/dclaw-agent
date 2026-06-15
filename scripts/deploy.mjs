#!/usr/bin/env node
/**
 * One-shot autonomous provision + deploy.
 *
 *   node scripts/deploy.mjs
 *
 * Reads credentials from PROJECT-KEYS.md, then:
 *   1. Provisions (or reuses) a Neon Postgres project and resolves a pooled
 *      connection string via the Neon API.
 *   2. Writes .env.local.
 *   3. Applies the Drizzle migration and seeds demo data.
 *   4. Links a Vercel project, pushes env vars, connects git auto-deploy, and
 *      deploys to production.
 *   5. Runs the golden eval suite and prints the live resolution rate.
 *
 * Idempotent: safe to re-run. Requires the `vercel` CLI on PATH.
 */
import fs from "node:fs";
import path from "node:path";
import { execSync } from "node:child_process";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const KEYS_FILE = path.join(ROOT, "PROJECT-KEYS.md");
const PROJECT_NAME = "resolve";
const NEON_API = "https://console.neon.tech/api/v2";

// ---------- helpers ----------
const log = (m) => console.log(`\x1b[36m[deploy]\x1b[0m ${m}`);
const die = (m) => {
  console.error(`\x1b[31m[deploy] ${m}\x1b[0m`);
  process.exit(1);
};

function readKeys() {
  if (!fs.existsSync(KEYS_FILE)) die("PROJECT-KEYS.md not found.");
  const out = {};
  for (const raw of fs.readFileSync(KEYS_FILE, "utf8").split("\n")) {
    const m = raw.match(/^([A-Z0-9_]+)=(.*)$/);
    if (m) out[m[1]] = m[2].trim().replace(/^["']|["']$/g, "");
  }
  return out;
}

async function neon(pathname, { method = "GET", token, body } = {}) {
  const res = await fetch(`${NEON_API}${pathname}`, {
    method,
    headers: {
      Authorization: `Bearer ${token}`,
      "Content-Type": "application/json",
      Accept: "application/json",
    },
    body: body ? JSON.stringify(body) : undefined,
  });
  if (!res.ok) die(`Neon API ${method} ${pathname} → ${res.status}: ${await res.text()}`);
  return res.json();
}

function sh(cmd, opts = {}) {
  return execSync(cmd, { cwd: ROOT, stdio: "inherit", ...opts });
}
function shCapture(cmd, opts = {}) {
  return execSync(cmd, { cwd: ROOT, encoding: "utf8", ...opts }).trim();
}

// ---------- 1. Neon ----------
async function provisionNeon(keys) {
  if (keys.NEON_DATABASE_URL) {
    log("Using provided NEON_DATABASE_URL.");
    return keys.NEON_DATABASE_URL;
  }
  const token = keys.NEON_API_KEY;
  if (!token) die("Need NEON_API_KEY or NEON_DATABASE_URL in PROJECT-KEYS.md.");

  const { projects } = await neon("/projects", { token });
  let project = projects.find((p) => p.name === PROJECT_NAME);

  let dbName, roleName;
  if (!project) {
    log(`Creating Neon project "${PROJECT_NAME}"…`);
    const created = await neon("/projects", {
      method: "POST",
      token,
      body: { project: { name: PROJECT_NAME, pg_version: 16 } },
    });
    project = created.project;
    // Prefer the connection URI returned at creation (includes password).
    const pooled = created.connection_uris?.find((u) => u.connection_uri?.includes("-pooler"));
    const uri = (pooled ?? created.connection_uris?.[0])?.connection_uri;
    if (uri) {
      log(`Neon project ${project.id} created.`);
      return ensureSsl(uri);
    }
    dbName = created.databases?.[0]?.name;
    roleName = created.roles?.[0]?.name;
  }

  log(`Reusing Neon project ${project.id}.`);
  if (!dbName || !roleName) {
    const { databases } = await neon(`/projects/${project.id}/databases`, { token });
    dbName = databases[0]?.name;
    roleName = databases[0]?.owner_name;
  }
  const { uri } = await neon(
    `/projects/${project.id}/connection_uri?database_name=${encodeURIComponent(dbName)}&role_name=${encodeURIComponent(roleName)}&pooled=true`,
    { token },
  );
  return ensureSsl(uri);
}

function ensureSsl(uri) {
  return uri.includes("sslmode=") ? uri : `${uri}${uri.includes("?") ? "&" : "?"}sslmode=require`;
}

// ---------- 2. env ----------
function writeEnv(databaseUrl, keys, appUrl) {
  const lines = [
    `DATABASE_URL=${databaseUrl}`,
    `OPENROUTER_API_KEY=${keys.OPENROUTER_API_KEY}`,
    `NEXT_PUBLIC_APP_URL=${appUrl}`,
  ];
  if (keys.OPENROUTER_MODELS_CHEAP) lines.push(`OPENROUTER_MODELS_CHEAP=${keys.OPENROUTER_MODELS_CHEAP}`);
  if (keys.OPENROUTER_MODELS_STRONG) lines.push(`OPENROUTER_MODELS_STRONG=${keys.OPENROUTER_MODELS_STRONG}`);
  if (keys.CLERK_SECRET_KEY) {
    lines.push(`CLERK_SECRET_KEY=${keys.CLERK_SECRET_KEY}`);
    lines.push(`NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY=${keys.CLERK_PUBLISHABLE_KEY ?? ""}`);
  }
  fs.writeFileSync(path.join(ROOT, ".env.local"), lines.join("\n") + "\n");
  log("Wrote .env.local");
}

// ---------- 4. Vercel ----------
function vercelEnvSet(name, value, token, scope) {
  const s = scope ? ` --scope ${scope}` : "";
  const t = token ? ` --token ${token}` : "";
  for (const target of ["production", "preview", "development"]) {
    try {
      sh(`vercel env rm ${name} ${target} --yes${t}${s}`, { stdio: "ignore" });
    } catch {
      /* not set yet */
    }
    execSync(`vercel env add ${name} ${target}${t}${s}`, {
      cwd: ROOT,
      input: value,
      stdio: ["pipe", "ignore", "inherit"],
    });
  }
  log(`Set Vercel env ${name}`);
}

function deployVercel(keys, databaseUrl, appUrl) {
  // Token is optional: if the Vercel CLI is already logged in we use that auth.
  const token = keys.VERCEL_TOKEN || "";
  const t = token ? ` --token ${token}` : "";
  const scope = keys.VERCEL_TEAM_SLUG || "";
  const s = scope ? ` --scope ${scope}` : "";
  if (!token) {
    try {
      log(`Using existing Vercel login: ${shCapture("vercel whoami")}`);
    } catch {
      die("No VERCEL_TOKEN and not logged in. Run `vercel login` or add VERCEL_TOKEN.");
    }
  }

  log("Linking Vercel project…");
  try {
    sh(`vercel project add ${PROJECT_NAME}${t}${s}`, { stdio: "ignore" });
  } catch {
    /* already exists */
  }
  sh(`vercel link --yes --project ${PROJECT_NAME}${t}${s}`);

  vercelEnvSet("DATABASE_URL", databaseUrl, token, scope);
  vercelEnvSet("OPENROUTER_API_KEY", keys.OPENROUTER_API_KEY, token, scope);
  vercelEnvSet("NEXT_PUBLIC_APP_URL", appUrl, token, scope);
  if (keys.CLERK_SECRET_KEY) {
    vercelEnvSet("CLERK_SECRET_KEY", keys.CLERK_SECRET_KEY, token, scope);
    vercelEnvSet("NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY", keys.CLERK_PUBLISHABLE_KEY ?? "", token, scope);
  }

  log("Connecting git for auto-deploy…");
  try {
    sh(`vercel git connect --yes${t}${s}`);
  } catch {
    log("git connect skipped (connect manually in Vercel dashboard if needed).");
  }

  log("Deploying to production…");
  const url = shCapture(`vercel deploy --prod --yes${t}${s}`);
  return url.split("\n").pop().trim();
}

// ---------- main ----------
(async () => {
  const keys = readKeys();
  if (!keys.OPENROUTER_API_KEY) die("Missing OPENROUTER_API_KEY in PROJECT-KEYS.md.");

  const databaseUrl = await provisionNeon(keys);

  // Temporary app URL; refined to the real deployment URL after first deploy.
  let appUrl = keys.NEXT_PUBLIC_APP_URL || `https://${PROJECT_NAME}.vercel.app`;
  writeEnv(databaseUrl, keys, appUrl);

  log("Applying migration…");
  sh("npm run db:migrate");
  log("Seeding demo data…");
  sh("npm run db:seed");

  const deployedUrl = deployVercel(keys, databaseUrl, appUrl);
  log(`Deployed: ${deployedUrl}`);

  // Re-point app URL env to the live URL for correct OpenRouter referer/links.
  if (deployedUrl?.startsWith("https://")) {
    appUrl = deployedUrl;
    writeEnv(databaseUrl, keys, appUrl);
    vercelEnvSet("NEXT_PUBLIC_APP_URL", appUrl, keys.VERCEL_TOKEN, keys.VERCEL_TEAM_SLUG || "");
  }

  log("Running golden eval suite (uses tokens, ~30s)…");
  try {
    sh("npm run eval");
  } catch {
    log("Eval run failed (non-fatal). Inspect with `npm run eval` once live.");
  }

  console.log(`\n\x1b[32m✔ Done.\x1b[0m  Live at: ${deployedUrl}`);
  console.log(`  Health:    ${deployedUrl}/api/health`);
  console.log(`  Console:   ${deployedUrl}/dashboard`);
  console.log(`  Build map: ${deployedUrl}/build`);
})();
