import { getDb } from "@/lib/db";
import { organizations } from "@/lib/db/schema";

/**
 * v1 single-tenant demo mode: the app operates on the seeded demo organization.
 * Multi-tenant auth (Clerk or lightweight email/password) is a documented
 * follow-up — `env.clerkEnabled()` gates it. Keeping this in one place means
 * pages never assume how the org is resolved.
 */
export async function getCurrentOrg() {
  const org = await getDb().query.organizations.findFirst({
    orderBy: (o, { asc }) => asc(o.createdAt),
  });
  if (!org) {
    throw new Error(
      "No organization found. Run `npm run db:seed` (or provision via /api/provision) to create the demo org.",
    );
  }
  return org as typeof organizations.$inferSelect;
}
