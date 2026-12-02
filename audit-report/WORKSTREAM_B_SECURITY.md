# Workstream B: Security and Authentication

Date: 2026-11-19  
Scope: static source and prior audit review plus focused API unit tests/typechecks. No production services, production credentials, or databases were accessed. No migrations or database writes were run.

## Summary

The existing implementation has substantial authentication safeguards. Prior reports `SECURITY_AUDIT.md` and `SPRINT_PART_3_AUTH_SECURITY.md` document and test exact production CORS origins, credentialed CORS, host-only HttpOnly cookies, Secure behavior, explicit production SameSite selection, Origin/Referer protection for state-changing cookie-authenticated requests, JWT validation, refresh rotation, database-backed session revocation, hashed one-time reset tokens, and provider webhook validation/replay handling.

This pass confirmed one additional input-hardening issue: password fields had no upper bound, while password hashing/verification uses synchronous scrypt. An authenticated or anonymous caller could submit a very large password within the HTTP body limit and force unnecessarily expensive synchronous work. Password entry is now capped at 1024 characters on login, password reset, first-login password change, and organization invitation activation. A focused regression test verifies oversized login/reset requests are rejected before service/hash work.

No other source vulnerability was confirmed in the reviewed flows. The deployment and multi-instance limitations below remain material and prevent this report from being a production sign-off.

## Findings by requested area

1. **Login, registration, reset, activation, logout:** Registration intentionally returns `410 PAID_CHECKOUT_REQUIRED`. Login errors use a generic invalid-credentials response and a dummy scrypt path for missing users. Reset requests return a generic accepted response; reset and activation tokens are one-time, expiring bearer tokens. Logout clears cookies and revokes the session. Password inputs now have a 1024-character maximum.
2. **JWT and refresh lifecycle:** Access tokens expire after 15 minutes; refresh sessions expire after 7 days, store only a token hash, rotate by compare-and-update, and are checked against database session state. Password reset revokes all user sessions; logout revokes the identified session. Focused tests passed.
3. **Cookies:** Auth cookies are HttpOnly, host-only (no Domain attribute), Secure in production and whenever SameSite=None, with the refresh cookie scoped to `/auth`. Production must explicitly set SameSite. Actual browser behavior requires the deployment's real HTTPS topology and cannot be established from source tests.
4. **CORS/CSRF/browser protection:** Production CORS requires exact HTTPS origins. Local development origins are allowed only outside production. OriginGuard checks the configured allowlist for state-changing requests and requires Origin/Referer when auth cookies are present. Browser/proxy deployment behavior remains unverified.
5. **Password/token storage:** Passwords use salted scrypt; legacy SHA-256 hashes are upgraded after successful login. Refresh and reset/activation token persistence is hashed. Newly generated reset/activation links use fragments to keep bearer tokens out of initial HTTP requests and referrers; frontend still accepts legacy query-token links during transition.
6. **Sessions/concurrency:** Sessions are per-device; refresh-token compare-and-update limits simultaneous rotation to one winner. Revocation is database-backed and protected requests check it. No global “log out all devices” product flow was added beyond password reset.
7. **Rate limits/enumeration:** Login, demo login, reset request/completion and activation have bounded in-memory per-process IP throttles. Missing-account login and reset-request responses reduce enumeration. **High residual risk:** process-local throttles do not coordinate across replicas and can be bypassed with distributed source IPs. Configure shared edge/API rate limiting before public multi-instance deployment; no Redis/shared limiter was present, and adding one would require deployment infrastructure and configuration not supplied here.
8. **Webhooks:** Generic payment webhooks require a timestamp within five minutes, HMAC-SHA256 over timestamp plus raw body, constant-time signature comparison, payment/order/amount/currency matching, and a unique provider/event ID for replay idempotency. PayU callbacks validate provider hashes and independently verify transaction status before applying transitions; event IDs and payment state prevent duplicate success effects. Production webhook behavior was not exercised.
9. **Secrets/environment:** Required database/JWT values and production CORS/SameSite/storage requirements are validated. Payment provider mode inputs are validated when PayU is selected. Values were not read into output or included in this report. A prior audit found stale log files with token/password-like metadata matches; their contents were not inspected or reproduced in this pass. Review sanitized logs and rotate credentials only if an owner confirms an actual secret was logged.
10. **Headers/production:** API bootstrap disables `x-powered-by` and adds `nosniff`, frame denial, restrictive API CSP, referrer and permissions policies, and production HSTS. These are API response headers; frontend document headers and actual production host headers still need separate deployment verification.

## Files changed in this pass

- `apps/api/src/auth/auth.controller.ts` — added 1024-character maximum validation for password inputs.
- `apps/api/src/auth/auth.controller.spec.ts` — added oversized-password rejection regression coverage.
- `audit-report/WORKSTREAM_B_SECURITY.md` — this report.

Other auth/security files already had uncommitted changes before this pass; they were inspected and preserved rather than reverted or rewritten. See `SPRINT_PART_3_AUTH_SECURITY.md` for that earlier implementation's file inventory.

## Tests and commands

Executed from the repository root:

| Command | Exit code/result |
| --- | --- |
| `pnpm --filter @hrm/api test -- --runInBand src/auth/auth.controller.spec.ts src/auth/auth.service.spec.ts src/auth/password-reset.service.spec.ts src/auth/activation.service.spec.ts src/common/origin.guard.spec.ts src/config/env.validation.spec.ts src/commerce/commerce.service.spec.ts src/commerce/payu.service.spec.ts` | 0 — 8 suites, 95 tests passed. |
| `pnpm --filter @hrm/api typecheck` | 0. |
| `pnpm --filter @hrm/web typecheck` | 0. |

Tests are unit/controller tests with mocks; there was no production or live payment-provider request. No build was run in this workstream. No database migration or destructive operation was run.

## Deployment owner configuration required

Before production deployment, the owner must configure and verify:

- `CORS_ORIGIN`: exact HTTPS frontend origin(s), chosen by the deployment owner; no wildcard or guessed domain.
- `AUTH_COOKIE_SAME_SITE`: explicitly choose `lax`, `strict`, or `none` after confirming the actual frontend/API site relationship and supported-browser behavior. Same-site custom domains are the previously documented recommended topology; no domain is assumed here.
- `NEXT_PUBLIC_API_BASE_URL`: actual HTTPS API base URL, then rebuild the frontend.
- `JWT_SECRET`, `DATABASE_URL`, and `DOCUMENT_STORAGE_ENCRYPTION_KEY`: provision securely in the hosting secret manager; do not send values in reports or logs.
- `PAYMENT_PROVIDER_MODE`: select the intended mode. For PayU also configure merchant credentials and callback URLs through the secret manager; configure `PAYMENT_WEBHOOK_SECRET` for the generic signed webhook endpoint if it is enabled.
- Shared edge/API throttling: configure limits for login, demo login, password reset, and activation across all replicas. Keep proxy/IP forwarding trusted only from the known hosting proxy layer.
- Frontend and API security headers: verify on actual HTTPS hosts, including cookies through login/refresh/logout and the chosen SameSite policy.
- Sanitized log review: determine whether any stale token/password-like matches represent real credentials; rotate only confirmed exposed values.

## Remaining issues / blockers

- Distributed rate limiting is not implemented in this repository; current auth throttles are per process.
- Production domains, cookie behavior, trusted proxy configuration, deployed headers, and edge limits are deployment-owner inputs and were not guessed or tested.
- No live browser test, production access, external webhook test, secret-value inspection, or security sign-off was performed.
