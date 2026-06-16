import Link from "next/link";
import {
  LayoutDashboard,
  Inbox,
  AlertTriangle,
  BookOpen,
  FlaskConical,
  Hammer,
  Workflow,
  Store,
  KeyRound,
} from "lucide-react";
import { NavLink } from "@/components/nav-link";

const groups = [
  {
    title: "Support Agent",
    items: [
      { href: "/dashboard", label: "Dashboard", icon: LayoutDashboard },
      { href: "/dashboard/tickets", label: "Inbox", icon: Inbox },
      { href: "/dashboard/escalations", label: "Escalations", icon: AlertTriangle },
      { href: "/dashboard/knowledge", label: "Knowledge", icon: BookOpen },
      { href: "/dashboard/evals", label: "Evals", icon: FlaskConical },
    ],
  },
  {
    title: "Platform",
    items: [
      { href: "/builder", label: "Agent Builder", icon: Workflow },
      { href: "/marketplace", label: "Marketplace", icon: Store },
      { href: "/settings/api", label: "API & SDK", icon: KeyRound },
    ],
  },
  {
    title: "Internal",
    items: [{ href: "/build", label: "Build", icon: Hammer }],
  },
];

export function AppShell({ children }: { children: React.ReactNode }) {
  return (
    <div className="min-h-screen bg-bg">
      <aside className="fixed inset-y-0 left-0 z-10 flex w-[220px] flex-col border-r border-border bg-surface">
        <div className="flex h-14 items-center px-5">
          <Link href="/dashboard" className="flex items-center gap-2">
            <span className="flex h-6 w-6 items-center justify-center rounded-[var(--radius)] bg-brand text-xs font-bold text-brand-fg">
              R
            </span>
            <span className="text-sm font-semibold tracking-tight text-fg">Resolve</span>
          </Link>
        </div>
        <nav className="flex flex-1 flex-col gap-4 px-3 py-2 overflow-y-auto">
          {groups.map((g) => (
            <div key={g.title}>
              <div className="px-2 pb-1 text-[10px] font-semibold uppercase tracking-wider text-muted">
                {g.title}
              </div>
              <div className="flex flex-col gap-1">
                {g.items.map(({ href, label, icon: Icon }) => (
                  <NavLink key={href} href={href}>
                    <Icon className="h-4 w-4" />
                    {label}
                  </NavLink>
                ))}
              </div>
            </div>
          ))}
        </nav>
        <div className="px-5 py-4 text-xs text-muted">Agent platform</div>
      </aside>

      <main className="pl-[220px]">
        <div className="mx-auto max-w-6xl px-8 py-10">{children}</div>
      </main>
    </div>
  );
}
