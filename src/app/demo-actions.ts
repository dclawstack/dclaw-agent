"use server";

/* ───────────────────────────────────────────────────────────────────────────
 * ⚠️  DEMO CONTROLS — REMOVE BEFORE PRODUCTION
 *
 * To remove the landing-page seed/clear buttons entirely, delete THREE things:
 *   1. this file (src/app/demo-actions.ts)
 *   2. src/components/demo-controls.tsx
 *   3. the <DemoControls /> usage + its import in src/app/page.tsx
 * The underlying seedDemo()/clearDemo() in src/lib/db/seed.ts can stay (the CLI
 * `npm run db:seed` uses them) or go — nothing else imports them.
 * ─────────────────────────────────────────────────────────────────────────── */

import { revalidatePath } from "next/cache";
import { seedDemo, clearDemo } from "@/lib/db/seed";

const PATHS = [
  "/",
  "/dashboard",
  "/dashboard/tickets",
  "/dashboard/escalations",
  "/dashboard/knowledge",
  "/dashboard/evals",
  "/builder",
  "/marketplace",
  "/build",
];

function revalidateAll() {
  for (const p of PATHS) revalidatePath(p);
}

export async function seedDemoData() {
  const summary = await seedDemo();
  revalidateAll();
  return summary;
}

export async function clearDemoData() {
  await clearDemo();
  revalidateAll();
}
