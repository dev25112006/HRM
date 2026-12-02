# Sprint Part 3: Production Authentication and Browser Security

Date: 2026-11-18
Status: **CODE-READY GUARDRAILS IMPLEMENTED; production domain policy and browser verification remain pending**
Target: Vercel frontend, Render NestJS service, Render PostgreSQL.

## Deployment topology evidence

- The deployment guide recommends HTTPS custom frontend/API hostnames under the same registrable domain, such as `app.<owned-domain>` and `api.<owned-domain>`, when retaining `SameSite=Lax`.
- `.env.example` contains development localhost values only. No real Vercel frontend domain, Render API domain, custom domain, or production secret was available or printed.
- Separate Vercel/Render default hostnames are cross-site. `SameSite=Lax` will not support ordinary credentialed fetches between unrelated sites. `SameSite=None; Secure` is required by browser cookie rules for cross-site cookies, but third-party-cookie restrictions may still block that topology.
- Cookies remain host-only (no `Domain` attribute), so the API host sets and receives its own cookies. This is appropriate for app/API subdomains when the requests are same-site.

The exact production origins and intended SameSite policy still require confirmation. I did not invent domains or make a production deployment.

## Implementation findings and changes

1. **Cookie attributes centralized** in `apps/api/src/auth/auth.controller.ts` for login, refresh, logout, and password-reset clearing. Access, refresh, and remember-me cookies are `HttpOnly`, host-only, and share a configurable SameSite value. They are `Secure` in production; `SameSite=None` also always sets `Secure`. Refresh cookie remains restricted to `/auth`.
2. **Production environment now fails closed** in `apps/api/src/config/env.validation.ts`: `CORS_ORIGIN` must be explicitly provided as exact HTTPS origins (no wildcard or path) and `AUTH_COOKIE_SAME_SITE` must be explicitly set to `lax`, `strict`, or `none`. No domain/site relation is guessed in code.
3. **CORS remains credentialed and exact-match.** Production no longer can silently start with the localhost CORS default; local development-origin exceptions remain disabled in production. State-changing browser requests continue through OriginGuard and the same allowlist.
4. **CSRF approach:** this app uses SameSite cookies plus Origin/Referer validation rather than a synchronizer token. OriginGuard rejects untrusted origins for every state-changing request and rejects missing Origin/Referer when access/refresh cookies are present. Safe reads are not treated as state changes. OriginGuard remains enabled globally.
5. **Non-browser calls:** cookie-free requests without Origin/Referer are allowed at the origin layer, but protected routes still require a signed bearer access token. Provider webhooks use provider signature checks. A general service-account/client-credentials issuance flow is not present, so arbitrary third-party API integrations are not currently supported; do not use browser cookies or disable guards as a workaround.
6. **Token exposure:** login/refresh return no access or refresh token in JSON; browser auth uses HttpOnly cookies. API code contains no logging of access/refresh cookie values. Password-reset and manual account-activation bearer links now put their one-time token in a URL fragment, which browsers do not send in the initial HTTP request; the pages immediately remove it from browser history. Legacy query-token links are still accepted by the frontend for compatibility during transition. Platform invite links already use fragments. This does not change the access/refresh API contract.
7. **JWT validation tightened** in `apps/api/src/auth/crypto.ts`: verify HS256 signatures as before, require the expected payload field types and integer `iat`/`exp`, and treat `exp` as exclusive (`exp <= now` is expired). Access token TTL is 15 minutes; refresh session TTL is 7 days and rotates with a compare-and-update guard.
8. **Logout/invalidation:** logout revokes the database session by the stored refresh-token hash. JwtAuthGuard checks session ID, `revokedAt`, and DB expiry on protected requests, so the access token stops working immediately after that session is revoked. Password reset revokes all active sessions.
9. **Headers:** API responses set `nosniff`, frame denial, no-referrer, restrictive API CSP, permissions policy, and production HSTS. These headers are on the API response host; they do not set the CSP of Vercel-served frontend documents. The frontend does not currently have a verified Vercel security-header policy. No real browser/proxy test was possible; headers should be checked on both production hosts before release.

## Focused test results

Command:

`pnpm --filter @hrm/api test -- --runInBand src/auth/auth.controller.spec.ts src/auth/auth.service.spec.ts src/auth/password-reset.service.spec.ts src/common/origin.guard.spec.ts src/config/env.validation.spec.ts`

Result: **PASS — 5 suites, 58 tests**. Coverage includes production cookie flags/policy, host-only cookie behavior, no auth tokens in login JSON, logout cookie clearing, refresh rotation/reuse rejection/expiry, JWT expiry and signature behavior, session revocation enforcement, reset-token storage as a hash and link-fragment emission, missing/untrusted Origin/Referer behavior, and production env/CORS validation.

Type checks:

- `pnpm --filter @hrm/api typecheck` — **PASS**, exit 0.
- `pnpm --filter @hrm/web typecheck` — **PASS**, exit 0.

No deployment, production-domain request, browser automation, or live-header check was performed. Builds were not run; type checks and focused automated tests were run.

## Code-ready vs. production-specific configuration

| Setting | Code status | Production action |
|---|---|---|
| Cookie flags / host scope | Implemented; HttpOnly, host-only, production Secure; None forces Secure | None |
| Cookie SameSite | Configurable and validated; no production default accepted | Confirm topology, then set Render `AUTH_COOKIE_SAME_SITE=lax` for same-site custom domains; use `none` only if cross-site topology is deliberate and browser behavior is verified |
| CORS | Exact HTTPS origin validation implemented | Set Render `CORS_ORIGIN` to actual frontend origin(s) |
| Frontend API URL | Existing `NEXT_PUBLIC_API_BASE_URL` contract retained | Set Vercel to actual HTTPS Render/custom API URL and rebuild frontend |
| JWT / storage secrets | Existing required-secret validation retained; values were not inspected or printed | Configure secret values in hosting dashboards; rotate/verify independently |
| HSTS / API headers | API middleware code-ready | Verify received headers on Render; configure and verify Vercel response headers separately |

## Remaining exact steps

1. Confirm exact production frontend and API origins (or confirm custom same-site domain plan).
2. Set Vercel `NEXT_PUBLIC_API_BASE_URL` and Render `CORS_ORIGIN` to those actual HTTPS origins; set Render `AUTH_COOKIE_SAME_SITE` according to their site relationship. No deployment has been made.
3. Confirm Vercel and Render secrets are set without sharing their values here.
4. Deploy through the normal release process after review, then use a real browser against production-like HTTPS hosts to test login, refresh rotation, logout, reset/activation, Origin/Referer rejection, credentialed CORS, and cookies in supported browsers.
5. Verify the actual Vercel and Render response headers, particularly HSTS and frontend CSP/frame/referrer policy. Do not infer frontend headers from API middleware.
6. If cross-site cookies are selected, test third-party-cookie behavior across supported browsers; a same-site custom-domain topology is the more reliable production configuration.

## Files changed for this task

- `apps/api/src/auth/auth.controller.ts`
- `apps/api/src/auth/auth.service.ts`
- `apps/api/src/auth/crypto.ts`
- `apps/api/src/config/env.validation.ts`
- `apps/api/src/config/env.validation.spec.ts`
- `apps/api/src/common/origin.guard.spec.ts`
- `apps/api/src/auth/auth.controller.spec.ts`
- `apps/api/src/auth/auth.service.spec.ts`
- `apps/api/src/auth/password-reset.service.spec.ts`
- `apps/api/src/employees/employees.service.ts`
- `apps/web/src/app/reset-password/page.tsx`
- `apps/web/src/app/activate/page.tsx`
- `.env.example`
- `DEPLOYMENT_GUIDE.md`
