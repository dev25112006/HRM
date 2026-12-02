# Enterprise Demo 2 Login Fix Report

## Result and root cause

All three Enterprise Demo Organization 2 accounts have valid credentials and successfully authenticated through the actual HTTP `POST /auth/login` controller against `hrm_demo_subscriptions`. No passwords or hashes were reset.

The root cause was a local database/API configuration mismatch. The demo users exist in `hrm_demo_subscriptions`, but the normal API configuration in the root `.env` points to `hrm_dev`; the frontend API URL was `http://localhost:4000`. An API started with the normal root configuration would look up these emails in `hrm_dev`; this demo seed created the records only in the separate demo database. The generic `Invalid credentials` response is returned when those users are not found. I did not connect to `hrm_dev` to inspect whether any independent records exist there, and did not change that database or production.

The ignored local `apps/web/.env.local` now points to `http://localhost:4001`. The new dev-only API launcher starts on loopback port 4001 when `DEMO_API_PORT=4001` is set, explicitly overrides the process database from the ignored demo configuration, and refuses to start unless the target is exactly loopback `hrm_demo_subscriptions` with local demo authorization enabled. The safe start command is `$env:DEMO_API_PORT='4001'; pnpm --filter @hrm/api demo:start:enterprise-2-api`. The web dev server must be restarted to load the updated API URL. No root `.env` was changed.

## Account and credential audit

The safe database verifier found the active organization `enterprise-demo-2`, the three expected active user records, lowercase-normalized email addresses, valid active memberships in that organization, correct organization roles and permission sets, and current scrypt password hashes. The protected credential file's three passwords authenticated successfully through `AuthService.login`, proving that the hashes match the stored credentials. The verifier also confirmed no tenant account has platform permissions. Passwords and hashes were omitted from console output and this report.

| Account | API login role | Organization | Permission scope |
| --- | --- | --- | --- |
| `enterprise2-admin@peoplepilot.local` | `org_admin` | `enterprise-demo-2` | Organization Admin permissions; no `platform.*` permissions |
| `enterprise2-hr@peoplepilot.local` | `hr_manager` | `enterprise-demo-2` | HR Manager permissions; no `platform.*` permissions |
| `enterprise2-employee@peoplepilot.local` | `employee` | `enterprise-demo-2` | 7 self-service permissions only |

## Actual HTTP login verification

The API was launched on `127.0.0.1:4001` using the guarded demo launcher and authenticated to `hrm_demo_subscriptions`. The reusable `demo:verify:enterprise-2-http-login` check sent real requests to `/auth/login` for each account. For all three, it verified a successful response with the expected role and tenant, `access_token` and `refresh_token` cookies, and a persisted tenant session. It then sent an incorrect password and confirmed HTTP 401. The temporary verification sessions were revoked during test cleanup. The check did not print credentials or session tokens.

This was an HTTP API test, **not a browser login test**. The web dev server was not started, so browser navigation was not verified. Restart it to pick up the updated ignored `.env.local` API base URL.

## Rate limiting

`AuthController` stores login attempts in an in-memory map keyed by request IP, not by email. It allows 10 login requests per IP in a 15-minute window. Every request is counted before authentication, including successful logins; successful login does not reset the counter. Entries expire after the window, and a process restart clears the in-memory map. This explains the separate “Too many login attempts” message after repeated attempts.

A development-only `POST /auth/dev/clear-login-lockout` method is available through the updated local demo API. It requires `NODE_ENV=development`, the local seed authorization flag, the exact `hrm_demo_subscriptions` database name, a loopback socket, and one of the three allowlisted demo emails. It deletes only the current loopback IP's `login:<ip>` map entry; because the existing limiter is IP-scoped, it cannot clear one email independently of other requests from that same localhost IP. It returns 404 outside the authorized local configuration and does not disable or weaken production rate limiting. The HTTP reset was executed successfully against the isolated demo API; a unit test confirms a different IP bucket remains untouched.

To clear the local lockout manually, POST JSON such as `{"email":"enterprise2-admin@peoplepilot.local"}` to `http://127.0.0.1:4001/auth/dev/clear-login-lockout` while the guarded demo API is running. This only resets localhost's temporary login counter.

## Files and local configuration changed

- `apps/api/src/dev/start-enterprise-demo-2-api.ts`: starts the API bound to loopback after validating the exact isolated database target.
- `apps/api/src/dev/verify-enterprise-demo-2-http-login.ts`: repeatable real HTTP login, invalid-password, cookie, tenant, and session verification.
- `apps/api/src/auth/auth.controller.ts`: guarded local IP-bucket reset endpoint.
- `apps/api/src/auth/auth.controller.spec.ts`: test that the local reset clears only its own IP bucket and preserves other IP entries.
- `apps/api/package.json`: scripts for starting and verifying the isolated demo API.
- Ignored local-only `apps/web/.env.local`: API origin changed to `http://localhost:4001`; restarting Next.js is required to reload it.
- Ignored local-only `apps/api/.env.demo-subscriptions.local` and `apps/api/ENTERPRISE_DEMO_2_LOCAL_CREDENTIALS.md` were read but not changed. Existing file ACL and Git ignore rules were retained.

## Verification run

- `pnpm --filter @hrm/api demo:verify:enterprise-2` — passed; database records, credential-backed AuthService logins, roles, organization context, and tenant isolation checks verified.
- `pnpm --filter @hrm/api demo:verify:enterprise-2-http-login` with `DEMO_API_PORT=4001` — passed for all three accounts, wrong-password rejection, session cookies, and persisted sessions.
- `POST /auth/dev/clear-login-lockout` on the isolated API — passed; cleared the localhost IP bucket.
- `pnpm --filter @hrm/api typecheck` — passed.
- `pnpm --filter @hrm/api build` — passed.
- Auth controller and service Jest tests — 2 suites / 50 tests passed.

Pnpm emitted the existing engine warning: this workspace requests Node `>=24.22.1 <25`, while the installed version is `24.22.0`. No typecheck, build, or test failure resulted.
