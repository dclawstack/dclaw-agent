# Consensus Bug Report — dclaw-agent/frontend

**Auditors:** opus-4.8 + sonnet-4.6 (independent) · reconciled by opus-4.8.
**Confirmed by both models: 2** · Opus: 11 · Sonnet: 15

## 🔴 Confirmed bugs (found by both models)

#### 1. 🟧 [HIGH/security] Demo seed/clear endpoints called without auth header — unauthenticated data access/escalation
- **Location:** `components/DemoControls.tsx:48`
- **Problem:** postJson POSTs to /api/v1/agent/demo/seed and /clear with no Authorization header. The seed response contains an access_token stored in localStorage as the session token, allowing any anonymous visitor on the public landing page to become authenticated as the demo user; the clear endpoint can destructively delete demo data. Unless strictly scoped server-side this enables unauthenticated privilege escalation/data wipe.
- **Fix:** Remove DemoControls from the public landing page or gate the demo endpoints with a secret/admin token server-side, and scope them strictly to the demo user.

#### 2. 🟧 [HIGH/correctness] FlowCanvas reports stale nodes/edges to parent via setTimeout closure
- **Location:** `components/flow/FlowCanvas.tsx:97`
- **Problem:** In onNodesChange/onEdgesChange handlers, setTimeout(() => onNodesChange?.(nodes), 0) captures the pre-update nodes/edges closure values, not the state produced by onNodesChangeInternal. The parent always receives the previous snapshot, so the latest canvas edit (move/deletion) is lost. On Save the parent persists outdated graph data.
- **Fix:** Apply changes to derive the new array (applyNodeChanges/applyEdgeChanges) and pass that up, or use a useEffect watching nodes/edges to emit current state. Remove the stale setTimeout approach.

