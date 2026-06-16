import Link from "next/link";
import { Store, Download } from "lucide-react";
import { getCurrentOrg } from "@/lib/auth";
import { listMarketplace } from "@/lib/builder/queries";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Stars, avgRating } from "@/components/marketplace/stars";
import { InstallButton } from "@/components/marketplace/install-button";
import { MarketplaceFilters } from "@/components/marketplace/filters";

export const dynamic = "force-dynamic";

export default async function MarketplacePage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string; category?: string }>;
}) {
  const { q, category } = await searchParams;
  const org = await getCurrentOrg();
  const all = await listMarketplace(org.id);

  const categories = Array.from(new Set(all.map((a) => a.category))).sort();

  const needle = (q ?? "").trim().toLowerCase();
  const agents = all.filter((a) => {
    if (category && a.category !== category) return false;
    if (!needle) return true;
    return (
      a.name.toLowerCase().includes(needle) ||
      (a.description ?? "").toLowerCase().includes(needle)
    );
  });

  return (
    <div className="mx-auto max-w-6xl px-8 py-10 space-y-8">
      <header className="flex items-start gap-3">
        <span className="mt-1 flex h-9 w-9 items-center justify-center rounded-[var(--radius)] bg-brand/15 text-brand">
          <Store className="h-5 w-5" />
        </span>
        <div>
          <h1 className="text-xl font-semibold text-fg">Marketplace</h1>
          <p className="text-sm text-muted">
            Discover and install community agents.
          </p>
        </div>
      </header>

      <MarketplaceFilters categories={categories} />

      {agents.length === 0 ? (
        <EmptyState filtered={all.length > 0} />
      ) : (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {agents.map((a) => (
            <Card key={a.id} className="flex flex-col">
              <Link
                href={`/marketplace/${a.id}`}
                className="flex-1 p-5 pb-3 transition-colors hover:bg-surface-2/40"
              >
                <div className="flex items-start justify-between gap-2">
                  <h3 className="text-sm font-semibold text-fg">{a.name}</h3>
                  <Badge tone="brand" className="capitalize shrink-0">
                    {a.category}
                  </Badge>
                </div>
                <p className="mt-2 line-clamp-2 text-sm text-muted">
                  {a.description || "No description provided."}
                </p>
                <div className="mt-4 flex items-center justify-between">
                  <Stars
                    value={avgRating(a.ratingSum, a.ratingCount)}
                    count={a.ratingCount}
                  />
                  <span className="inline-flex items-center gap-1 text-xs text-muted">
                    <Download className="h-3.5 w-3.5" />
                    {a.installCount}
                  </span>
                </div>
              </Link>
              <CardContent className="pt-0">
                <InstallButton agentId={a.id} className="w-full" />
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}

function EmptyState({ filtered }: { filtered: boolean }) {
  return (
    <Card>
      <CardContent className="flex flex-col items-center gap-2 py-16 text-center">
        <Store className="h-8 w-8 text-muted" />
        <h3 className="text-sm font-semibold text-fg">
          {filtered ? "No agents match your filters" : "The marketplace is quiet"}
        </h3>
        <p className="max-w-md text-sm text-muted">
          {filtered
            ? "Try a different search term or category."
            : "The marketplace only shows published, public agents from other organizations. In this single-tenant demo there are none yet — publish an agent from another org to see it here."}
        </p>
      </CardContent>
    </Card>
  );
}
