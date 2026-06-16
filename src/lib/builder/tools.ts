/**
 * Safe tool registry for builder agents. Tools are intentionally limited and
 * sandboxed — no arbitrary code, SSRF-guarded HTTP, arithmetic-only calculator.
 */

export interface ToolResult {
  ok: boolean;
  value: unknown;
  error?: string;
}

/** Block requests to private / loopback / link-local hosts (basic SSRF guard). */
function isBlockedHost(hostname: string): boolean {
  const h = hostname.toLowerCase();
  if (h === "localhost" || h.endsWith(".local") || h.endsWith(".internal")) return true;
  // IPv4 private ranges + loopback + link-local + metadata
  const m = h.match(/^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/);
  if (m) {
    const [a, b] = [Number(m[1]), Number(m[2])];
    if (a === 127 || a === 10 || a === 0) return true;
    if (a === 169 && b === 254) return true; // link-local incl. 169.254.169.254
    if (a === 192 && b === 168) return true;
    if (a === 172 && b >= 16 && b <= 31) return true;
  }
  if (h === "::1" || h.startsWith("fc") || h.startsWith("fd") || h.startsWith("fe80")) return true;
  return false;
}

async function httpGet(url: string): Promise<ToolResult> {
  let parsed: URL;
  try {
    parsed = new URL(url);
  } catch {
    return { ok: false, value: null, error: `invalid url: ${url}` };
  }
  if (parsed.protocol !== "https:" && parsed.protocol !== "http:") {
    return { ok: false, value: null, error: "only http(s) allowed" };
  }
  if (isBlockedHost(parsed.hostname)) {
    return { ok: false, value: null, error: "blocked host (SSRF guard)" };
  }
  try {
    const ctrl = new AbortController();
    const t = setTimeout(() => ctrl.abort(), 10_000);
    const res = await fetch(parsed.toString(), {
      signal: ctrl.signal,
      headers: { "User-Agent": "Resolve-Agent/1.0" },
      redirect: "follow",
    });
    clearTimeout(t);
    const text = (await res.text()).slice(0, 8000);
    return { ok: res.ok, value: { status: res.status, body: text } };
  } catch (e) {
    return { ok: false, value: null, error: e instanceof Error ? e.message : String(e) };
  }
}

/** Arithmetic-only evaluator: digits, + - * / ( ) . and spaces. No identifiers. */
function calculator(expression: string): ToolResult {
  if (!/^[\d\s+\-*/().]+$/.test(expression)) {
    return { ok: false, value: null, error: "calculator accepts only numbers and + - * / ( )" };
  }
  if (expression.length > 200) return { ok: false, value: null, error: "expression too long" };
  try {
    // Safe: input is whitelisted to arithmetic chars only.
    const fn = new Function(`"use strict"; return (${expression});`);
    const v = fn();
    if (typeof v !== "number" || !Number.isFinite(v)) {
      return { ok: false, value: null, error: "non-finite result" };
    }
    return { ok: true, value: v };
  } catch (e) {
    return { ok: false, value: null, error: e instanceof Error ? e.message : "eval error" };
  }
}

export async function runTool(
  tool: string,
  args: Record<string, unknown>,
): Promise<ToolResult> {
  switch (tool) {
    case "http_get":
      return httpGet(String(args.url ?? ""));
    case "calculator":
      return calculator(String(args.expression ?? ""));
    case "current_time":
      return { ok: true, value: new Date().toISOString() };
    default:
      return { ok: false, value: null, error: `unknown tool: ${tool}` };
  }
}

export const TOOL_NAMES = ["http_get", "calculator", "current_time"] as const;
