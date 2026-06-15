# Consensus Bug Report — dclaw-agent/backend

**Auditors:** opus-4.8 + sonnet-4.6 (independent) · reconciled by opus-4.8.
**Confirmed by both models: 8** · Opus: 12 · Sonnet: 15

## 🔴 Confirmed bugs (found by both models)

#### 1. 🟥 [CRITICAL/security] Unauthenticated demo seed/clear endpoints allow data loss and auth bypass
- **Location:** `app/api/v1/endpoints/demo.py:418`
- **Problem:** Both /demo/seed and /demo/clear lack any authentication. /clear deletes the demo user, agents, runs, logs, teams, and ALL global-scope memories (which is the default scope for real user memories), and /seed returns a valid access_token for the demo user, allowing any anonymous caller to obtain an authenticated session. This is remotely exploitable data loss and auth bypass.
- **Fix:** Gate both endpoints behind authentication (admin/debug flag), never return an access token for a shared account, and filter demo memories by a distinguishing tag rather than deleting by scope.

#### 2. 🟥 [CRITICAL/security] Server-Side Request Forgery via api_caller / call_tool user-controlled URL
- **Location:** `app/services/tool_registry.py:138`
- **Problem:** The api_caller tool (and call_tool in execution.py) issues HTTP requests to a fully user-controlled URL with no scheme/host allowlist or private-IP filtering. An attacker can target internal services (e.g. cloud metadata 169.254.169.254, localhost admin ports) to exfiltrate credentials.
- **Fix:** Validate URL scheme is http/https, resolve and block private/loopback/link-local IP ranges, disable redirects, and ideally restrict to an allowlist.

#### 3. 🟥 [CRITICAL/security] Arbitrary remote code execution via code_executor tool
- **Location:** `app/services/tool_registry.py:183`
- **Problem:** code_executor writes arbitrary user-supplied Python to a temp file and runs it with python3 in a normal subprocess with full filesystem/network access and the server's privileges. POST /tools/{slug}/execute exposes this to any authenticated user, giving full RCE on the backend host.
- **Fix:** Remove this tool or run untrusted code only inside a strongly isolated sandbox (container/gVisor/seccomp with no network and dropped privileges/resource limits).

#### 4. 🟧 [HIGH/security] Run stream endpoint is unauthenticated with no ownership check
- **Location:** `app/api/v1/endpoints/runs.py:151`
- **Problem:** stream_run has no get_current_user dependency and no ownership check, so anyone can probe any run's status/existence by UUID, unlike all other run endpoints.
- **Fix:** Require get_current_user and verify run ownership before streaming.

#### 5. 🟧 [HIGH/security] Path traversal sandbox check uses prefix string match
- **Location:** `app/services/tool_registry.py:170`
- **Problem:** The workspace containment check uses str(target).startswith(str(workspace_resolved)). A sibling path like /tmp/dclaw_workspace_evil starts with /tmp/dclaw_workspace and passes the check, allowing access outside the workspace.
- **Fix:** Use target.is_relative_to(workspace_resolved) (Python 3.9+) or check with a trailing separator.

#### 6. 🟨 [MEDIUM/concurrency] Temporary node patching mutates and commits shared agent definition
- **Location:** `app/services/multi_agent.py:129`
- **Problem:** To apply a per-step system_prompt override, the code mutates agent_def.nodes and later restores+commits. Because agent_def is a persisted row, execute_agent's intermediate commits flush the patched nodes to the DB before the restore, corrupting the agent definition (and racing under concurrent runs).
- **Fix:** Build a detached/in-memory copy of the agent definition for execution instead of mutating and committing the persistent row.

#### 7. 🟨 [MEDIUM/correctness] execute_team silently skips missing agents without failing the run
- **Location:** `app/services/multi_agent.py:117`
- **Problem:** When an agent referenced by a team step is not found, the loop records a failed step_output but then calls continue instead of break and does not set failed=True. The team run is reported as completed even though a step never ran, and downstream steps receive incomplete pipeline_state. The invalid-UUID branch correctly uses break.
- **Fix:** Set failed = True and break when agent_def is None, consistent with the invalid-agent_id branch.

#### 8. ⬜ [LOW/security] get_optional_user / login do not enforce is_active flag
- **Location:** `app/api/v1/endpoints/auth.py:42`
- **Problem:** Authentication paths ignore is_active: get_optional_user returns a user without checking is_active, and the login endpoint issues a JWT without checking is_active, unlike get_current_user. Deactivated/banned users can authenticate or be treated as valid actors.
- **Fix:** Return None / reject when not user.is_active, matching get_current_user.

