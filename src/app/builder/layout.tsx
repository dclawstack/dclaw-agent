import { AppShell } from "@/components/app-shell";

export default function BuilderLayout({ children }: { children: React.ReactNode }) {
  return <AppShell>{children}</AppShell>;
}
