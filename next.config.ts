import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // legacy/ holds the archived FastAPI backend + old frontend; never compile it.
  outputFileTracingExcludes: {
    "*": ["./legacy/**/*"],
  },
  eslint: { ignoreDuringBuilds: true },
  experimental: {
    // server actions used for agent runs / mutations
    serverActions: { bodySizeLimit: "2mb" },
  },
};

export default nextConfig;
