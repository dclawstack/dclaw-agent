# TestForge Consensus — frontend

**Models:** anthropic/claude-opus-4.8 (A) vs anthropic/claude-sonnet-4.6 (B)
**Path:** `/Users/rp/Documents/Tharuni WN/dclaw-agent/frontend`

A bug is CONFIRMED only when BOTH models' generated tests FAIL (both reproduce it).

| Finding | File:line | Severity | Opus-4.8 | Sonnet-4.6 | Verdict |
|---------|-----------|----------|----------|------------|---------|
| Missing Rate Limiting | `package.json:1` | medium | PASS (2✓) | PASS (4✓) | 🟢 NOT REPRODUCED |

## Generated tests

### Missing Rate Limiting — verdict: 🟢 NOT REPRODUCED

**Opus-4.8** (`security-package-l1.test.ts`, PASS (2✓)):

```ts
import { describe, it, expect } from "vitest";

// Synthetic auth handler with and without rate limiting.
type Req = { ip: string };
type Result = { status: number; body: string };

// Foot-gun: unprotected login endpoint that accepts unlimited attempts.
function makeUnprotectedLogin() {
  let attempts = 0;
  return function login(_req: Req): Result {
    attempts++;
    // Always processes the request, no matter how many times it's hit.
    return { status: 401, body: "invalid credentials" };
  };
}

// Safe fix: a simple in-memory fixed-window rate limiter wrapping the handler.
function makeRateLimitedLogin(maxAttempts: number, windowMs: number, now: () => number) {
  const hits = new Map<string, { count: number; resetAt: number }>();
  return function login(req: Req): Result {
    const current = now();
    const entry = hits.get(req.ip);
    if (!entry || current >= entry.resetAt) {
      hits.set(req.ip, { count: 1, resetAt: current + windowMs });
    } else {
      entry.count++;
      if (entry.count > maxAttempts) {
        return { status: 429, body: "too many requests" };
      }
    }
    return { status: 401, body: "invalid credentials" };
  };
}

describe("missing rate limiting on auth endpoint", () => {
  it("demonstrates the foot-gun: brute-force attempts are never throttled", () => {
    const login = makeUnprotectedLogin();
    const responses: Result[] = [];
    for (let i = 0; i < 1000; i++) {
      responses.push(login({ ip: "10.0.0.1" }));
    }
    // Every single attempt was processed — no 429 ever returned.
    expect(responses.every((r) => r.status === 401)).toBe(true);
    expect(responses.some((r) => r.status === 429)).toBe(false);
  });

  it("asserts the fix: rate limiter returns 429 after the allowed window quota", () => {
    let clock = 0;
    const login = makeRateLimitedLogin(5, 60_000, () => clock);
    const responses: Result[] = [];
    for (let i = 0; i < 20; i++) {
      responses.push(login({ ip: "10.0.0.1" }));
    }
    // First 5 attempts pass through to auth logic, the rest are throttled.
    expect(responses.slice(0, 5).every((r) => r.status === 401)).toBe(true);
    expect(responses.slice(5).every((r) => r.status === 429)).toBe(true);

    // A different IP is tracked independently.
    expect(login({ ip: "10.0.0.2" }).status).toBe(401);

    // After the window elapses, the same IP is allowed again.
    clock += 60_000;
    expect(login({ ip: "10.0.0.1" }).status).toBe(401);
  });
});
```

**Sonnet-4.6** (`security-package-l1.test.ts`, PASS (4✓)):

```ts
import { describe, it, expect } from "vitest";

// Synthetic in-memory rate limiter (simulates what express-rate-limit does)
function createRateLimiter(options: { windowMs: number; max: number }) {
  const hits = new Map<string, { count: number; resetAt: number }>();

  return function limit(ip: string, now: number): { allowed: boolean; remaining: number; retryAfter?: number } {
    const entry = hits.get(ip);
    if (!entry || now >= entry.resetAt) {
      hits.set(ip, { count: 1, resetAt: now + options.windowMs });
      return { allowed: true, remaining: options.max - 1 };
    }
    if (entry.count >= options.max) {
      return { allowed: false, remaining: 0, retryAfter: entry.resetAt - now };
    }
    entry.count += 1;
    return { allowed: true, remaining: options.max - entry.count };
  };
}

// Simulates an auth endpoint handler WITHOUT rate limiting
function unprotectedAuthHandler(attempts: string[]): { accepted: number; rejected: number } {
  let accepted = 0;
  // No limiting — every request goes through
  for (const _attempt of attempts) {
    accepted += 1;
  }
  return { accepted, rejected: 0 };
}

// Simulates an auth endpoint handler WITH rate limiting
function protectedAuthHandler(
  attempts: Array<{ ip: string; ts: number }>,
  limiter: ReturnType<typeof createRateLimiter>
): { accepted: number; rejected: number } {
  let accepted = 0;
  let rejected = 0;
  for (const { ip, ts } of attempts) {
    const result = limiter(ip, ts);
    if (result.allowed) {
      accepted += 1;
    } else {
      rejected += 1;
    }
  }
  return { accepted, rejected };
}

describe("Auth endpoint rate limiting", () => {
  it("demonstrates the foot-gun: without rate limiting, brute-force attempts all succeed", () => {
    // Simulate 200 rapid login attempts from the same IP
    const attempts = Array.from({ length: 200 }, (_, i) => `attempt-${i}`);
    const result = unprotectedAuthHandler(attempts);

    // All 200 requests are accepted — classic brute-force vulnerability
    expect(result.accepted).toBe(200);
    expect(result.rejected).toBe(0);

    // This is dangerous: an attacker can try unlimited passwords
    expect(result.accepted).toBeGreaterThan(10);
  });

  it("safe fix: rate limiter blocks excessive requests from the same IP within the time window", () => {
    const MAX_REQUESTS = 5;
    const WINDOW_MS = 15 * 60 * 1000; // 15 minutes
    const limiter = createRateLimiter({ windowMs: WINDOW_MS, max: MAX_REQUESTS });

    const BASE_TS = 1_000_000;
    // 20 rapid attempts from the same IP within the same window
    const attempts = Array.from({ length: 20 }, (_, i) => ({
      ip: "192.168.1.1",
      ts: BASE_TS + i * 100, // 100 ms apart — all within the 15-min window
    }));

    const result = protectedAuthHandler(attempts, limiter);

    // Only MAX_REQUESTS should be accepted; the rest are blocked
    expect(result.accepted).toBe(MAX_REQUESTS);
    expect(result.rejected).toBe(20 - MAX_REQUESTS);
  });

  it("safe fix: rate limit resets after the time window expires", () => {
    const MAX_REQUESTS = 5;
    const WINDOW_MS = 15 * 60 * 1000;
    const limiter = createRateLimiter({ windowMs: WINDOW_MS, max: MAX_REQUESTS });

    const BASE_TS = 1_000_000;
    const ip = "10.0.0.1";

    // First window: exhaust the limit
    const firstWindow = Array.from({ length: MAX_REQUESTS }, (_, i) => ({
      ip,
      ts: BASE_TS + i * 100,
    }));
    const firstResult = protectedAuthHandler(firstWindow, limiter);
    expect(firstResult.accepted).toBe(MAX_REQUESTS);
    expect(firstResult.rejected).toBe(0);

    // One more request in the same window should be rejected
    const overLimit = protectedAuthHandler([{ ip, ts: BASE_TS + 1000 }], limiter);
    expect(overLimit.rejected).toBe(1);

    // After the window resets, requests are allowed again
    const secondWindow = Array.from({ length: MAX_REQUESTS }, (_, i) => ({
      ip,
      ts: BASE_TS + WINDOW_MS + i * 100, // new window
    }));
    const secondResult = protectedAuthHandler(secondWindow, limiter);
    expect(secondResult.accepted).toBe(MAX_REQUESTS);
    expect(secondResult.rejected).toBe(0);
  });

  it("safe fix: different IPs each get their own independent quota", () => {
    const MAX_REQUESTS = 3;
    const limiter = createRateLimiter({ windowMs: 60_000, max: MAX_REQUESTS });

    const BASE_TS = 500_000;
    const ips = ["1.1.1.1", "2.2.2.2", "3.3.3.3"];

    // Each IP sends MAX_REQUESTS + 1 attempts
    const attempts = ips.flatMap((ip) =>
      Array.from({ length: MAX_REQUESTS + 1 }, (_, i) => ({ ip, ts: BASE_TS + i * 50 }))
    );

    const result = protectedAuthHandler(attempts, limiter);

    // Each IP gets MAX_REQUESTS accepted and 1 rejected
    expect(result.accepted).toBe(ips.length * MAX_REQUESTS);
    expect(result.rejected).toBe(ips.length * 1);
  });
});
```

