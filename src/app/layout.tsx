import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Resolve — AI Support Agent",
  description:
    "Connect your inbox. Resolve autonomously resolves Tier-1 support tickets, escalates the rest, and shows a trace for every one.",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
