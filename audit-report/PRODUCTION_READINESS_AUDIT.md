# MYR HRM Production Readiness Audit

Audit date: 2026-11-18  
Workspace: `C:\Users\akash\OneDrive\Desktop\HRM software`  
Branch / HEAD: `staging` / `3e34316` (`feat: expand HRM platform modules and workflows`)

## Executive summary

| Measure | Result |
|---|---:|
| Product implementation | **63%** |
| Production readiness | **46%** |
| Product work remaining | **37%** (= 100 - 63) |
| Production readiness gap | **54%** (= 100 - 46) |
| Critical issues | **0 confirmed** |
| High priority issues | **5 open grouped risks** |
| Medium priority issues | **5 open grouped risks** |
| Low priority issues | **3 open quality items** |
| Frontend build | **PASS** (Next.js 15 production build) |
| Backend build | **BLOCKED** (Prisma engine DLL rename EPERM; existing API process also held Nest output map) |
| Typecheck | **PASS** (API and web) |
| Unit tests | **PASS** (37 API suites / 336 tests) |
| Integration tests | **NOT RUN** (no isolated test database) |
| E2E tests | **NOT RUN** |
| Security audit | **PARTIAL** (static review and focused unit coverage; no full DAST/browser session tests) |
| Tenant isolation | **PARTIAL / NOT VERIFIED end-to-end** |
| Database | **PASS locally** (schema valid, 19 migrations, `hrm_dev` up to date) |
| Deployment configuration | **INCOMPLETE** |
| Decision | **NOT READY FOR DEPLOYMENT** |

The severity counts cover unresolved grouped risks: five high groups (production cookie topology, tenant-isolation proof, provider E2E, durable storage/recovery, and dependency advisories including five high advisories), five medium groups (API build environment lock, email delivery verification, shared rate limiting, monitoring, and performance measurement), and three low groups (API lint warnings, web lint warnings, and missing frontend tests). Fixed findings below are not included. These percentages use evidence-weighted categories below. They are audit scores, not claims that a corresponding percentage of user journeys was executed.

## Initial baseline and preservation

- The brief names `C:\Projects\HRM-software`, but the actual authorized workspace is the OneDrive Desktop path above. No files from another checkout were used.
- Git had substantial staged/unstaged user work and untracked reports/tests before this audit. No pre-existing changes were reverted. Review `git status` before integrating.
- Last completed step before this continuation: earlier inventory, most API/web checks, 34 suites/297 tests, and the initial progress report. Remaining at that point: verify current layout changes, reconcile migration status, rerun current tests/builds, investigate security findings, and create all nine final reports.
- This continuation verified the layout edits with web typecheck/build; checked the configured local database without writes; reran API suite; added a focused CSRF guard check and API response headers; corrected one API lint type; and updated stale deployment documentation.
- No database writes, migrations, reset, deployment, external payment, or customer data mutation occurred.

## Architecture and implementation overview

The product is a pnpm monorepo with a Next.js 15 / React 19 / TypeScript frontend (`apps/web`), a NestJS 11 modular-monolith API (`apps/api`), a shared package (`packages/shared`), Prisma 6.19.3, and PostgreSQL. Docker Compose provisions PostgreSQL only. The API composes authentication, tenant, permission, subscription entitlement, origin, and feature modules in one process. See `API_ENDPOINT_INVENTORY.md` for controller route inventory and `DATABASE_AUDIT.md` for schema notes.

## Scores and evidence

### Product implementation: 63%

| Category | Weight | Score | Evidence / remaining work |
|---|---:|---:|---|
| Core people, attendance, leave, payroll | 30 | 21 | Routes, services, DTOs and unit tests exist. Business workflows were not run end-to-end against an isolated database. |
| Roles, tenant workflows, settings | 18 | 11 | Global guards and tenant-scoped services exist; a few focused tests pass. Cross-tenant negative tests across every model remain absent. |
| Recruitment, vendors, documents | 15 | 10 | Modules and service tests exist; end-to-end role/data flows are not comprehensively verified. |
| Subscription, commerce, provisioning | 17 | 11 | Plan entitlements, outbox, PayU adapter, verification/reconciliation and unit coverage exist. No merchant callback transaction was executed. |
| Reports, audit and platform administration | 10 | 6 | Implemented routes and pages are present; broad UI action and tenant workflow checks remain outstanding. |
| Frontend route functionality and UX | 10 | 4 | Production build enumerates routes. Build is not proof of interactive behavior; no browser regression run was available. |
| **Total** | **100** | **63** | |

### Production readiness: 46%

| Category | Weight | Score | Evidence / remaining work |
|---|---:|---:|---|
| Build, type safety and automated unit tests | 20 | 15 | API/web typechecks, schema validation, web production build and 336 API tests passed. API production build was blocked by Windows file locks. |
| Authentication, security and authorization | 25 | 14 | Guards, validation, HTTP-only cookies, origin checks and new response headers exist. Browser CSRF, cookie deployment, permissions, and tenant boundaries still need integration testing. |
| Database and migration safety | 15 | 11 | Local schema valid and DB migration status up to date; no staging/production DB inspection or restore drill. |
| Deployment and external integrations | 20 | 4 | Deployment guide exists; production origins, provider credentials, durable storage and live email/payment paths unverified. |
| Logging, monitoring and recovery | 10 | 1 | Readiness endpoints and application logs exist. No configured external error tracking or evidenced backup restore/alerting. |
| Performance and capacity | 10 | 1 | Code review only; no representative dataset or load run. No capacity claim is made. |
| **Total** | **100** | **46** | |

## Findings and remediation

1. **High — cookie-authenticated state changes accepted missing Origin/Referer.** `OriginGuard` previously accepted all requests lacking both headers. It now rejects requests with `access_token` or `refresh_token` cookies when both are missing while preserving safe reads and cookie-free server-to-server requests. New unit tests pass. Live browser and webhook compatibility still requires integration verification.
2. **Medium — API responses lacked baseline browser security headers.** Added `nosniff`, frame denial, restrictive API CSP, referrer and permissions policies, production HSTS, and disabled Express `x-powered-by` in `main.ts`. Typecheck passed; HTTP-level header smoke test remains pending because no API process could safely be restarted.
3. **Low — API lint error used an empty-object generic.** Replaced `CommerceOrderGetPayload<{}>` with `CommerceOrderGetPayload<Prisma.CommerceOrderDefaultArgs>`. API typecheck and lint now pass (262 warnings remain).
4. **Medium — deployment guide contradicted current implementation.** It described PayU as absent and email coverage inaccurately. Updated it to describe the implemented PayU adapter and tests while retaining the external merchant E2E limitation; documented email relay scope and same-site cookie topology.
5. **High — production cookie topology is not established.** Cookies use `SameSite=Lax`; Vercel and Render default domains are different sites. Use HTTPS custom domains under the same registrable domain and exact CORS origin before production browser login. Default platform hostnames have not been verified as supported.
6. **High — production email and payment are not externally verified.** HTTP email relay and PayU adapter exist, but no provider delivery or merchant callback transaction was run. Keep sandbox mode until test transactions are completed.
7. **High — backup, restore, monitoring and durable-storage configuration are external prerequisites.** Local Compose only has PostgreSQL; production backup, restore drill, mounted encrypted private document storage, and error tracking are not evidenced.
8. **High — dependency advisories remain.** Prior `pnpm audit --prod` recorded 9 advisories (5 high / 4 moderate). It was not rerun in this continuation; compatibility-reviewed fixes are pending.
9. **High — tenant-isolation proof is incomplete.** Guard and scoped-service code exist, but no isolated two-organization API integration test verified all sensitive modules.
10. **Medium — API production build is blocked in this Windows workspace.** Prisma query-engine DLL rename returned `EPERM`, and direct Nest compilation hit `EBUSY` on an output map; re-run in clean CI or after the existing file lock clears.
11. **Medium — login throttling is process-local.** Configure shared edge/API rate limiting before multiple replicas.
12. **Medium — monitoring and recovery are not operationally evidenced.** Configure external error tracking, backup/restore, and alerts.
13. **Medium — performance is unmeasured.** No representative load/query-plan test was run.
14. **Low — code and UI quality warnings remain.** API lint: 262 warnings; web lint passes with warnings for unused values, `<img>`, and hook dependencies; the web test script is a placeholder.

## Current verification commands

| Command | Result |
|---|---|
| `pnpm --filter @hrm/api typecheck` | PASS after final API type fix |
| `pnpm --filter @hrm/web typecheck` | PASS |
| `pnpm --filter @hrm/api test -- --runInBand` | PASS, 37 suites / 336 tests |
| Focused commerce and OriginGuard specs | PASS, 2 suites / 22 tests |
| `pnpm --filter @hrm/shared build` | PASS |
| `pnpm --filter @hrm/api prisma:validate` | PASS |
| `pnpm --filter @hrm/api prisma:migrate:status` | PASS; 19 migrations, schema up to date on local `hrm_dev` |
| `pnpm --filter @hrm/api lint` | PASS with 262 warnings after correction |
| `pnpm --filter @hrm/web lint` | PASS with existing warnings |
| `pnpm --filter @hrm/web build` | PASS; Next.js 15.5.28 compiled and produced App Router / Pages Router outputs |
| `pnpm --filter @hrm/api build` | FAIL before Nest compile: Prisma query-engine DLL rename returned `EPERM`; direct Nest build hit an existing locked `dist` map. No process was stopped. |
| Web tests | Script is placeholder `echo "no tests yet" && exit 0`; no meaningful frontend tests exist. |

## Remaining work

Complete the priorities in `REMAINING_WORK.md`: run API build after the process releases its locked DLL/output; add safe database-backed integration tests for tenant boundaries and role access; execute browser journeys across roles; validate configured production-origin cookies; test email and PayU in provider sandbox; configure and rehearse backups/restoration, durable document storage and monitoring; rerun dependency audit and review advisories; then update this decision using the results. Do not deploy until the high-priority items are closed.

## Final RC verification addendum — 2026-11-18

The earlier summary tables are historical. Current final checks: API tests 38 suites / 346 tests PASS; API/web typechecks and shared build PASS; API lint PASS with 264 warnings; web lint PASS with 43 warnings. API production build fails at Prisma Windows DLL rename `EPERM`; web production build passes with a fresh isolated output directory outside the sandbox after default and sandboxed attempts failed. Fresh dependency audit reports 9 advisories (5 high/4 moderate). No isolated tenant database/browser/provider/restore/load run was available. **Final decision remains NOT READY FOR DEPLOYMENT.** See `FINAL_RELEASE_CANDIDATE_REPORT.md` for exact evidence.

## Final release-candidate verification — 2026-11-18

This current pass supersedes conflicting earlier check results. API production build still fails during Prisma Client generation with Windows DLL rename `EPERM`, including an approved outside-sandbox retry. Web production build passes only when directed to a fresh isolated output directory and run outside the sandbox; default `.next-production` failed `EINVAL`, and the sandboxed isolated build failed worker spawn `EPERM`. Shared package build and API/web typechecks pass. API lint exits zero with 264 warnings; web lint exits zero with 43 warnings and reports `next lint` deprecation. Full API unit suite: 38 suites / 346 tests pass. No isolated DB integration or browser E2E ran. A fresh `pnpm audit --prod` found 9 production advisories (5 high / 4 moderate). Docker access is denied, test DB/backup preflight inputs are absent, and the configured E2E target is `hrm_dev`, not an established isolated database. Email/PayU settings are absent; no backup restore or load test occurred.

The web build initially modified `apps/web/tsconfig.json` and `apps/web/next-env.d.ts` to point at its temporary output; those generated edits were restored. No product implementation files were changed in this final verification. Source review identified an uncapped `GET /organizations` limit with eager membership/role-permission includes; measure and add a maximum before release. Metadata-only log scan found 32 short `token` and 64 short `password` assignment matches in stale `api-live.log`; values were withheld and no conclusion about actual secrets is made. An owner should inspect a sanitized copy and rotate any real credential if present. See `FINAL_RELEASE_CANDIDATE_REPORT.md` for detailed evidence, disposition and blockers. Final decision: **NOT READY FOR DEPLOYMENT**.
