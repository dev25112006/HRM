# Security Audit

Date: 2026-11-18. Scope is static source review plus API unit suite; no external scanner, browser penetration test, DAST, or production environment access was used.

## Controls observed

- Global JWT authentication, tenant membership, permission and subscription entitlement guards are registered in `apps/api/src/app.module.ts`; selected public routes are explicit.
- Global Nest validation uses whitelist, rejects unexpected fields, and transforms DTOs. Controller DTOs use `class-validator`.
- Auth uses HTTP-only cookies and password reset token persistence/hash workflow. Login and reset request limits exist in an in-memory per-process map; it is bounded but not shared across replicas.
- CORS allows exact configured origins; localhost fallback is restricted to non-production. Credentialed requests are enabled.
- Provider webhook code validates payment provider signatures/hashes; API supports raw body. Keep sandbox completion disabled in production.
- Documents have private encrypted storage and constrained file response headers; production env requires storage encryption key.
- Secrets are read from environment, no `.env` values were printed. `.env.example` is a template.

## Fixes in this audit

1. `apps/api/src/common/origin.guard.ts`: missing Origin and Referer now fails for state-changing requests carrying access or refresh cookies. Cookie-free server integrations remain allowed. Added three explicit tests; full API suite and focused specs passed.
2. `apps/api/src/main.ts`: disables Express identification and sets `nosniff`, frame denial, restrictive API CSP, referrer policy, permissions policy, and production HSTS. Headers have compile/typecheck coverage; live HTTP response verification remains pending.
3. `apps/api/src/auth/auth.controller.ts`: corrected misleading comment on Lax cookies; different localhost ports are cross-origin but same-site.

## Findings

| Severity | Finding | State |
|---|---|---|
| High | Production auth cookies are `SameSite=Lax`; default Vercel/Render hostnames are cross-site, so browser cookie auth is not a verified deployment topology. | Use HTTPS custom subdomains under the same registrable domain; browser test before deployment. |
| High | CSRF behavior is unit-tested but not tested in a real browser/proxy topology; absent-origin cookie case is now rejected. | Integration/browser test pending. |
| High | Login throttling is process-local and can be bypassed/fragmented across instances; no global API rate limiter was identified. | Configure shared edge/API throttling before public multi-instance launch. |
| Medium | No global Helmet package/security middleware was present; this audit adds a concise API header middleware. Next frontend CSP/security policy is not independently configured here. | Verify deployed headers and frontend CSP. |
| Medium | No demonstrated monitoring/error tracking or backup restore process. | Configure and rehearse externally. |
| Medium | Last captured production dependency audit found 9 advisories (5 high, 4 moderate); audit not rerun this session. | Re-run and apply compatibility-reviewed updates. |
| Medium | Many controllers rely on service-level tenant scoping. Static inspection/tests do not prove IDOR resistance across every route/model. | Add database-backed role/tenant negative tests. |
| Low | API has 262 lint warnings, including explicit `any`, unused values and unsafe casts. | Incremental cleanup; avoid broad rewrite. |

## Attack surface notes

- SQL injection: business queries primarily use Prisma query API. `auth.service.ts` uses parameterized `Prisma.sql` tagged raw queries for reset-token writes; no string concatenation was found in sampled queries.
- XSS: no runtime browser test performed; React escaping is the default, but user-authored rich HTML/sanitization was not exhaustively audited.
- IDOR / tenant isolation: tenant guard and tenant-scoped service query patterns exist; not all resource identifiers were exercised with cross-organization identities.
- File access: document file route is permission-checked and private; durable private mount still required.
- Error disclosure: health readiness reports capability booleans and does not return raw connection failure. Other errors were not exhaustively checked for sensitive data.
- Cookie production settings include Secure and HttpOnly; there is no configurable cookie domain, and Lax requires a same-site custom domain arrangement.

**Overall: PARTIAL, not a security sign-off.** Complete browser security tests, dependency remediation, shared rate limits, monitoring, and tenant-negative API tests before production.

## Multi-tenant authorization audit update — 2026-11-18

Status: **PARTIAL; no security sign-off.** Static inspection reviewed tenant guards and representative employee, attendance, leave, payroll, recruitment, document, vendor, report, and organization-settings service/controller paths. The sampled tenant services derive scope from authenticated JWT `orgId`; platform endpoints retain separate Platform Admin guards. No confirmed bypass was established in those sampled paths, so no speculative authorization changes were made.

Existing real-PostgreSQL integration tests exercise cross-tenant IDs in employees, attendance, leave, recruitment, and payroll. The E2E harness is hardcoded to local `hrm_dev`, requires external backup/manifest inputs and a Docker Compose database, and currently lacks the foreign HR Manager fixture and requested integration coverage for vendors, documents/files, reports/exports, settings/role management, bulk and nested operations, and several other organization-owned models. Docker is unavailable here. The suite was not run; no `hrm_dev` test writes or migrations were performed.

Safe verification run: vendor and document unit specs passed (16 tests across 2 suites; mocked dependencies); API TypeScript typecheck completed with exit status 0. These checks do not establish database-backed tenant isolation.

A dedicated test database and approval to apply existing migrations there are required to finish the requested two-tenant matrix. Detailed scope, limitations, and next steps are in `audit-report/SPRINT_PART_2_TENANT_SECURITY.md`.

## Production authentication/browser security update — 2026-11-18

Code changes centralize auth-cookie options, require explicit production HTTPS CORS origins and explicit `AUTH_COOKIE_SAME_SITE`, tighten JWT claims/expiry verification, preserve database-backed session invalidation, and move newly issued password-reset and manual activation tokens to URL fragments (frontend accepts legacy query links during transition). OriginGuard and the exact CORS allowlist remain enforced. No auth tokens are returned in login JSON or written to application logs in inspected paths. The documented non-browser strategy is provider-signed webhooks; no generic service-account issuance flow exists.

Repository guidance recommends HTTPS custom app/API domains under one registrable domain for `SameSite=Lax`; no actual production domains are configured in the example environment. Separate Vercel/Render default hostnames are cross-site and are not verified for browser cookie auth. The real domains and matching SameSite choice remain deployment inputs. Cookies are host-only; `SameSite=None` always implies Secure and may still be blocked by third-party-cookie policy.

Focused checks passed: 5 API suites / 58 tests and API + web TypeScript checks. No deployment or live browser/proxy-header verification occurred. API headers do not establish frontend CSP/HSTS; verify both production hosts. See `audit-report/SPRINT_PART_3_AUTH_SECURITY.md` for exact evidence and release steps.

## Final release-candidate verification — 2026-11-18

This current pass supersedes conflicting earlier check results. API production build still fails during Prisma Client generation with Windows DLL rename `EPERM`, including an approved outside-sandbox retry. Web production build passes only when directed to a fresh isolated output directory and run outside the sandbox; default `.next-production` failed `EINVAL`, and the sandboxed isolated build failed worker spawn `EPERM`. Shared package build and API/web typechecks pass. API lint exits zero with 264 warnings; web lint exits zero with 43 warnings and reports `next lint` deprecation. Full API unit suite: 38 suites / 346 tests pass. No isolated DB integration or browser E2E ran. A fresh `pnpm audit --prod` found 9 production advisories (5 high / 4 moderate). Docker access is denied, test DB/backup preflight inputs are absent, and the configured E2E target is `hrm_dev`, not an established isolated database. Email/PayU settings are absent; no backup restore or load test occurred.

The web build initially modified `apps/web/tsconfig.json` and `apps/web/next-env.d.ts` to point at its temporary output; those generated edits were restored. No product implementation files were changed in this final verification. Source review identified an uncapped `GET /organizations` limit with eager membership/role-permission includes; measure and add a maximum before release. Metadata-only log scan found 32 short `token` and 64 short `password` assignment matches in stale `api-live.log`; values were withheld and no conclusion about actual secrets is made. An owner should inspect a sanitized copy and rotate any real credential if present. See `FINAL_RELEASE_CANDIDATE_REPORT.md` for detailed evidence, disposition and blockers. Final decision: **NOT READY FOR DEPLOYMENT**.
