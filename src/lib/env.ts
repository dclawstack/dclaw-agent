/**
 * Centralized, lazily-validated environment access.
 * We avoid throwing at import time so the app can build on Vercel before all
 * optional integrations are configured. Each getter validates what it needs.
 */

function required(name: string): string {
  const v = process.env[name];
  if (!v) {
    throw new Error(
      `Missing required env var ${name}. Set it locally in .env.local and on Vercel.`,
    );
  }
  return v;
}

export const env = {
  databaseUrl: () => required("DATABASE_URL"),
  openRouterKey: () => required("OPENROUTER_API_KEY"),

  // Optional knobs
  cheapModels: () =>
    (process.env.OPENROUTER_MODELS_CHEAP ?? "openai/gpt-4o-mini")
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean),
  strongModels: () =>
    (
      process.env.OPENROUTER_MODELS_STRONG ??
      "anthropic/claude-3.7-sonnet,openai/gpt-4o"
    )
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean),

  clerkEnabled: () =>
    Boolean(
      process.env.CLERK_SECRET_KEY &&
        process.env.NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY,
    ),
  authSecret: () => process.env.AUTH_SECRET ?? "dev-insecure-secret",
  appUrl: () => process.env.NEXT_PUBLIC_APP_URL ?? "http://localhost:3000",

  stripeEnabled: () => Boolean(process.env.STRIPE_SECRET_KEY),
};
