# TestForge Consensus — backend

**Models:** anthropic/claude-opus-4.8 (A) vs anthropic/claude-sonnet-4.6 (B)
**Path:** `/Users/rp/Documents/Tharuni WN/dclaw-agent/backend`

A bug is CONFIRMED only when BOTH models' generated tests FAIL (both reproduce it).

| Finding | File:line | Severity | Opus-4.8 | Sonnet-4.6 | Verdict |
|---------|-----------|----------|----------|------------|---------|
| Missing Rate Limiting | `package.json:1` | medium | PASS (2✓) | PASS (3✓) | 🟢 NOT REPRODUCED |

## Generated tests

### Missing Rate Limiting — verdict: 🟢 NOT REPRODUCED

**Opus-4.8** (`security-package-l1.test.ts`, PASS (2✓)):

```ts
import { describe, it, expect } from "vitest";

// Recreate the foot-gun: an auth handler with no rate limiting allows
// unlimited brute-force attempts against a password.
type Attempt = { ip: string; password: string };

function makeUnlimitedAuth(correctPassword: string) {
  return function handle(attempt: Attempt): { ok: boolean; blocked: boolean } {
    return { ok: attempt.password === correctPassword, blocked: false };
  };
}

// The safe fix: a simple in-memory fixed-window rate limiter wrapping auth.
function makeRateLimitedAuth(correctPassword: string, max: number) {
  const counts = new Map<string, number>();
  return function handle(attempt: Attempt): { ok: boolean; blocked: boolean } {
    const n = (counts.get(attempt.ip) ?? 0) + 1;
    counts.set(attempt.ip, n);
    if (n > max) return { ok: false, blocked: true };
    return { ok: attempt.password === correctPassword, blocked: false };
  };
}

describe("missing rate limiting on auth endpoint", () => {
  it("foot-gun: allows unlimited brute-force attempts", () => {
    const handle = makeUnlimitedAuth("s3cret");
    const guesses = ["a", "b", "c", "d", "e", "f", "g", "h", "i", "s3cret"];
    const results = guesses.map((g) => handle({ ip: "1.2.3.4", password: g }));
    // None of the attempts were ever blocked, no matter how many were tried.
    expect(results.every((r) => r.blocked === false)).toBe(true);
    // The attacker eventually guesses correctly with no resistance.
    expect(results[results.length - 1].ok).toBe(true);
  });

  it("fix: rate limiter blocks excessive attempts from the same IP", () => {
    const handle = makeRateLimitedAuth("s3cret", 5);
    const wrong = Array.from({ length: 10 }, (_, i) => `guess${i}`);
    const results = wrong.map((g) => handle({ ip: "1.2.3.4", password: g }));
    const blocked = results.filter((r) => r.blocked);
    expect(blocked.length).toBeGreaterThan(0);
    // Even a later correct password is blocked once the limit is exceeded.
    const afterLimit = handle({ ip: "1.2.3.4", password: "s3cret" });
    expect(afterLimit.blocked).toBe(true);
    expect(afterLimit.ok).toBe(false);
    // A different IP is unaffected by the first IP's limit.
    const otherIp = handle({ ip: "9.9.9.9", password: "s3cret" });
    expect(otherIp.blocked).toBe(false);
    expect(otherIp.ok).toBe(true);
  });
});
```

**Sonnet-4.6** (`security-package-l1.test.ts`, PASS (3✓)):

```ts
import { describe, it, expect } from "vitest";

// Synthetic simulation of an auth endpoint handler with and without rate limiting.
// We recreate the foot-gun (no rate limiting) and the safe fix (with a simple in-memory limiter).

// ---- Foot-gun: auth handler with NO rate limiting ----
function createUnprotectedAuthHandler() {
  let loginAttempts = 0;

  return function authHandler(username: string, password: string): { success: boolean; attempts: number } {
    loginAttempts += 1;
    const success = username === "admin" && password === "correct-password";
    return { success, attempts: loginAttempts };
  };
}

// ---- Safe fix: auth handler WITH a simple in-memory rate limiter ----
interface RateLimitStore {
  [ip: string]: { count: number; windowStart: number };
}

function createRateLimitedAuthHandler(maxAttempts: number, windowMs: number) {
  const store: RateLimitStore = {};
  let loginAttempts = 0;

  return function authHandler(
    ip: string,
    username: string,
    password: string,
    now: number = Date.now()
  ): { success: boolean; blocked: boolean; attempts: number } {
    if (!store[ip]) {
      store[ip] = { count: 0, windowStart: now };
    }

    const record = store[ip];

    // Reset window if expired
    if (now - record.windowStart > windowMs) {
      record.count = 0;
      record.windowStart = now;
    }

    record.count += 1;

    if (record.count > maxAttempts) {
      return { success: false, blocked: true, attempts: loginAttempts };
    }

    loginAttempts += 1;
    const success = username === "admin" && password === "correct-password";
    return { success, blocked: false, attempts: loginAttempts };
  };
}

describe("Auth endpoint rate limiting", () => {
  it("demonstrates the foot-gun: unprotected handler allows unlimited brute-force attempts", () => {
    const authHandler = createUnprotectedAuthHandler();
    const BRUTE_FORCE_ATTEMPTS = 1000;

    let successfulBreachAttempt = false;

    for (let i = 0; i < BRUTE_FORCE_ATTEMPTS; i++) {
      const result = authHandler("admin", `password-guess-${i}`);
      // Every single request goes through — no blocking whatsoever
      expect(result.attempts).toBe(i + 1);
    }

    // After 1000 attempts, the attacker is still not blocked
    const finalAttempt = authHandler("admin", "correct-password");
    successfulBreachAttempt = finalAttempt.success;

    // The handler processed all 1001 requests without any rate limiting
    expect(finalAttempt.attempts).toBe(BRUTE_FORCE_ATTEMPTS + 1);
    expect(successfulBreachAttempt).toBe(true); // brute force succeeded
  });

  it("safe fix: rate-limited handler blocks excessive login attempts from the same IP", () => {
    const MAX_ATTEMPTS = 5;
    const WINDOW_MS = 60_000; // 1 minute
    const authHandler = createRateLimitedAuthHandler(MAX_ATTEMPTS, WINDOW_MS);

    const attackerIp = "192.168.1.100";
    const baseTime = 1_000_000; // fixed timestamp to avoid flakiness

    // First MAX_ATTEMPTS requests should be processed normally
    for (let i = 1; i <= MAX_ATTEMPTS; i++) {
      const result = authHandler(attackerIp, "admin", `wrong-password-${i}`, baseTime);
      expect(result.blocked).toBe(false);
      expect(result.attempts).toBe(i);
    }

    // The (MAX_ATTEMPTS + 1)th request within the same window should be blocked
    const blockedResult = authHandler(attackerIp, "admin", "correct-password", baseTime);
    expect(blockedResult.blocked).toBe(true);
    expect(blockedResult.success).toBe(false);
    // loginAttempts counter should NOT have incremented for the blocked request
    expect(blockedResult.attempts).toBe(MAX_ATTEMPTS);
  });

  it("safe fix: rate limit window resets after the time window expires", () => {
    const MAX_ATTEMPTS = 3;
    const WINDOW_MS = 60_000;
    const authHandler = createRateLimitedAuthHandler(MAX_ATTEMPTS, WINDOW_MS);

    const ip = "10.0.0.1";
    const baseTime = 2_000_000;

    // Exhaust the rate limit
    for (let i = 1; i <= MAX_ATTEMPTS; i++) {
      const result = authHandler(ip, "admin", `bad-${i}`, baseTime);
      expect(result.blocked).toBe(false);
    }

    // Still blocked within the window
    const stillBlocked = authHandler(ip, "admin", "correct-password", baseTime + WINDOW_MS - 1);
    expect(stillBlocked.blocked).toBe(true);

    // After the window expires, the IP should be allowed again
    const afterWindowReset = authHandler(ip, "admin", "correct-password", baseTime + WINDOW_MS + 1);
    expect(afterWindowReset.blocked).toBe(false);
    expect(afterWindowReset.success).toBe(true);
  });
});
```

