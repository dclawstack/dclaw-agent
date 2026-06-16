import { NextResponse } from "next/server";
import { eq } from "drizzle-orm";
import { getDb } from "@/lib/db";
import { builderAgents } from "@/lib/db/schema";
import { authenticateApiKey } from "@/lib/apikey";

export const dynamic = "force-dynamic";

// GET /api/v1/agents — list the authenticated org's agents.
export async function GET(req: Request) {
  const orgId = await authenticateApiKey(req.headers.get("authorization"));
  if (!orgId) return NextResponse.json({ error: "unauthorized" }, { status: 401 });

  const rows = await getDb()
    .select({
      id: builderAgents.id,
      name: builderAgents.name,
      description: builderAgents.description,
      status: builderAgents.status,
      updatedAt: builderAgents.updatedAt,
    })
    .from(builderAgents)
    .where(eq(builderAgents.orgId, orgId));

  return NextResponse.json({ agents: rows });
}
