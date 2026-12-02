# MYR HRM Final Release Candidate Verification

Date: 2026-11-18 (Asia/Kolkata)  
Scope: final verification of existing Parts 1–5 and production audit work. No commit, push, deploy, production migration, destructive operation, real payment, or production-data mutation was performed.

## Final decision

# NOT READY FOR DEPLOYMENT

The API production build is blocked by a repeatable Prisma Windows DLL rename failure. Tenant-isolation workflows, recovery, external providers, and browser behavior lack required direct evidence. The web build and unit suite passing do not meet the release gates by themselves.

## A–D. Scores and issue counts

| Measure | Result | Basis |
|---|---:|---|
| Product implementation | **63%** | Existing evidence-weighted estimate; substantial modules/services/routes exist, while integrated role workflows remain unverified |
| Production readiness | **46%** | Existing evidence-weighted score; web build/typechecks/unit tests pass, but API build, tenant E2E, providers, recovery, deployment operations and performance remain open |
| Remaining product implementation work | **37%** | 100% minus implementation score |
| Production-readiness gap | **54%** | 100% minus readiness score |
| Critical issues | **0 confirmed** | No critical live incident was established from available evidence |
| High issues | **5 grouped** | API production build blocked; 5 high production dependency advisories; tenant isolation not E2E proven; no backup/restore evidence; core external email/PayU flows unverified |
| Medium issues | **6 grouped** | Production cookie topology unset; possible credential-labeled historical log entries; no isolated integration DB; deployment/provider settings unverified; performance/pagination risk; no live monitoring/runtime evidence |
| Low issues | **3 grouped** | API/web lint warnings; web test script is a placeholder; historical logs and browser checks are stale/unavailable |

Issue counts are grouped by release concern. The dependency audit separately found **9 advisories: 5 high and 4 moderate**. Scores are audit judgments, not percentages of routes or user journeys exercised.

## E–H. Build, quality and tests

| Check | Result |
|---|---|
| API production build `pnpm --filter @hrm/api build` | **FAIL / BLOCKED** before Nest compilation. Prisma Client generation fails to rename `query_engine-windows.dll.node` with `EPERM`, both in the sandbox and on an approved outside-sandbox retry. No process was stopped and no generated output was deleted. |
| Web production build | **PASS in isolated output**. Default `.next-production` attempt failed `EINVAL` on an existing `static` entry. A sandboxed fresh-output attempt failed worker `spawn EPERM`. Outside the sandbox, `HRM_NEXT_DIST_DIR=.next-release-candidate` compiled and finished static generation/tracing for 61 pages/routes. |
| Shared package build | **PASS**. Generated `packages/shared/dist/index.js`, maps, and `index.d.ts` exist. |
| API typecheck | **PASS**, exit 0 |
| Web typecheck | **PASS**, exit 0 |
| API lint | **PASS**, 0 errors / **264 warnings** |
| Web lint | **PASS**, **43 warning occurrences**; `next lint` deprecation warning |
| API unit suite | **PASS**, 38 suites / 346 tests |
| Integration tests | **BLOCKED / NOT RUN**. The current E2E harness targets local `hrm_dev`, requires Docker Compose, a verified backup/hash and an external fixture manifest. `hrm_dev` was not established as isolated; Docker API access returned permission denied and E2E preflight keys are absent. |
| Browser E2E | **BLOCKED**. Browser access host unavailable. |
| Focused security tests | **PASS as part of the full API suite**: auth/controller/guard, OriginGuard, environment validation, token/reset, PayU hash/service and permission-related specs all passed. No separate live security test was run. |
| Dependency audit | **PASS with findings**. Fresh `pnpm audit --prod` returned 9 advisories (5 high / 4 moderate); no dependency upgrades were made. |
| Database migration status | **NOT VERIFIED in this run**. No database connection/status query or migration was run; earlier local status is historical only. |

The expected mocked commerce retry error printed during its passing unit test; it is not evidence of a live incident. `git diff --check` found no whitespace errors (only line-ending normalization notices).

## I–J. Tenant isolation and authentication/security

- Static review sampled tenant scoping in employees, attendance, leave, payroll, recruitment, vendors, documents, reports and settings. Global JWT, tenant, permission and subscription guards are present. No cross-tenant bypass was confirmed in the sampled code review.
- Existing database-backed tests cover some cross-tenant employee, attendance, leave, recruitment and payroll IDs. They target `hrm_dev` and do not cover every role, tenant-owned list/search/export/bulk/nested route. They were not run. **Tenant isolation is NOT VERIFIED end-to-end.**
- Auth/security unit coverage in the full passing suite includes JWT expiry/session checks, role and permission behavior, OriginGuard behavior for cookie-authenticated writes, production environment/CORS validation, reset token handling, and logout/refresh behaviors. Login responses are tested without access/refresh token fields.
- Production `.env` lacks `AUTH_COOKIE_SAME_SITE`; production startup requires an explicit value. Actual Vercel/Render origins are unknown. Exact HTTPS CORS allowlisting and OriginGuard checks are implemented. Cookies are HttpOnly, Secure in production, host-only, and require topology-compatible SameSite policy.
- API security headers are source-reviewed (`nosniff`, frame denial, restrictive API CSP, referrer/permissions policies, production HSTS); no live header response or frontend CSP was verified.
- Historical `api-live.log` has 32 `token` and 64 `password` assignment-pattern matches across 32 lines. Metadata scan found the matched values were at most 8 characters; values were not printed. These may be benign placeholders, but their nature is **unresolved**. Have an owner review a sanitized copy and rotate any real credential found. Do not distribute the raw log.

**Security conclusion:** partially verified by source and unit tests; tenant boundary, production cookie behavior, live headers, and historical log exposure remain open.

## K–M. Recovery, integrations and performance

- **Database backup/restore:** no automated backup, verified backup artifact, or restore drill was evidenced. The E2E harness's backup inputs are not configured. Docker Compose provides only a local PostgreSQL volume. No migrations or database writes were performed.
- **File recovery:** document storage is local and AES-GCM encrypted; attendance evidence storage is local and not encrypted at rest by its storage class. No durable Render disk/object store or joint DB/file restore was verified. Encryption-key escrow is unverified.
- **Email:** `EMAIL_PROVIDER_URL` and `EMAIL_PROVIDER_API_KEY` are absent from `.env`. The HTTP relay has mocked unit coverage only. No invitation or notification delivery was attempted. **BLOCKED.**
- **PayU:** test merchant key/salt are absent. Hash/service unit tests pass, but no sandbox transaction, callback verification, reconciliation, or duplicate transaction against PayU occurred. **BLOCKED and not PayU verified.** No real payment was made.
- **Performance:** no safe load test, representative query plan, slow-query telemetry, p95/p99/throughput measurement, or browser API-call measurement was available. No performance figures are claimed. Static review found paging in many employee/attendance/leave/recruitment/document/vendor/report routes, but `GET /organizations` accepts an unbounded caller-provided `limit` and eagerly includes membership/role-permission relations. Cap and test this platform-admin endpoint before release. This is a source finding, not a measured latency result.

## N. Deployment readiness

- No `vercel.json` or `render.yaml` deployment manifest was found. The deployment guide documents Vercel/Render commands, health endpoints and migration-before-start guidance, but provider dashboard settings/build/start/health checks were not accessible or verified. API's own build did not produce a verified release artifact.
- Environment variable names were inspected without printing values. `NEXT_PUBLIC_API_BASE_URL`, `CORS_ORIGIN`, `DATABASE_URL`, and `JWT_SECRET` names are present in `.env`; `AUTH_COOKIE_SAME_SITE`, email relay keys, and PayU merchant credentials are absent. Production-only values belong in provider secret settings.
- The `.env` database URL query key inventory showed `schema`; PostgreSQL SSL mode, pooler/connection limit, provider DB plan and replica budget were not verified. Require provider SSL and confirm pool sizing before launch.
- `/health` and `/health/readiness` exist in source. No deployed health check, HTTPS header, Vercel/Render build/start configuration, or rollback was exercised. The guide says migrations precede API startup; a tested rollback or backward-compatible migration runbook is absent.

## O. Files changed and fixes applied

No product implementation files were changed in this final verification. The Next build temporarily edited `apps/web/tsconfig.json` and `apps/web/next-env.d.ts` for the isolated output path; those generated edits were restored. Shared/web build artifacts are ignored by Git. Existing Part 1–5 source, migration, tests and reports remain uncommitted and untouched by this audit. No staging or commit occurred.

Updated reports: the nine production audit reports (`PRODUCTION_AUDIT_PROGRESS`, `PRODUCTION_READINESS_REPORT`, `PRODUCTION_READINESS_AUDIT`, `SECURITY_AUDIT`, `DATABASE_AUDIT`, `DEPLOYMENT_READINESS`, `PERFORMANCE_REPORT`, `LOG_ERROR_REPORT`, `REMAINING_WORK`), plus `SPRINT_PART_5_E2E_INTEGRATIONS.md`, `FEATURE_VERIFICATION_MATRIX.md`, and this report.

## P. Exact next actions requiring you

1. Run API production build in a clean Windows/CI environment where the Prisma DLL is not locked. Do not terminate an unidentified Node process. Confirm a real API build artifact before release.
2. Keep the successful isolated web build output, but schedule future builds in clean CI or repair the malformed default `.next-production` output only after confirming it is disposable. Re-run both builds together in release CI.
3. Review and compatibility-upgrade the dependencies with the 9 reported advisories (5 high, 4 moderate), then rerun audit/build/tests.
4. Create a dedicated disposable PostgreSQL database and backup it. Update/guard E2E preflight so tests cannot target `hrm_dev` or production; only then run the two-tenant/four-role integration suite and add vendor/document/report/settings/bulk/export coverage.
5. Bound `GET /organizations` pagination and add a regression test for maximum limit and select only needed nested fields.
6. Have a security owner inspect a sanitized `api-live.log` excerpt for the credential-labeled fields; rotate any actual credential and remove sensitive historical logs from shared locations if found.
7. Confirm custom HTTPS frontend/API domains; configure `NEXT_PUBLIC_API_BASE_URL`, exact `CORS_ORIGIN`, and a deliberate `AUTH_COOKIE_SAME_SITE`; verify browser cookie, CSRF, redirect, console/network, responsive, navigation and theme behavior.
8. Configure a controlled email relay and recipient; verify invitation/reset delivery. Configure PayU test credentials and complete a successful sandbox transaction plus callback/hash/reconciliation/idempotency checks. Never use production payment credentials.
9. Configure encrypted database and file backups, retention/alerts, durable private file storage and independent key escrow; restore into a new disposable target and record RPO/RTO evidence.
10. Verify Vercel/Render commands, environment secrets, health/readiness checks, PostgreSQL SSL/pool sizing, and rollback in provider configuration. Run safe query-plan and load measurements on representative staging data.
11. Re-run the complete release checks after the above work. Preserve the dirty-worktree changes until their owner reviews and stages them.

## Git safety snapshot

The repository worktree is dirty with pre-existing changes from Parts 1–5 plus the audit report updates listed above. No files were staged or committed. Do not commit, push, deploy, migrate production, or run destructive cleanup as part of this verification.

`git status --short` at report time showed these modified (`M`) paths:

```text
.env.example
DEPLOYMENT_GUIDE.md
apps/api/src/auth/auth.controller.spec.ts
apps/api/src/auth/auth.controller.ts
apps/api/src/auth/auth.service.spec.ts
apps/api/src/auth/auth.service.ts
apps/api/src/auth/crypto.ts
apps/api/src/auth/password-reset.service.spec.ts
apps/api/src/auth/subscription-access.guard.spec.ts
apps/api/src/auth/subscription-access.guard.ts
apps/api/src/commerce/commerce.service.ts
apps/api/src/common/origin.guard.spec.ts
apps/api/src/common/origin.guard.ts
apps/api/src/config/env.validation.ts
apps/api/src/documents/documents.service.spec.ts
apps/api/src/documents/documents.service.ts
apps/api/src/employees/employees.service.ts
apps/api/src/main.ts
apps/api/src/platform/plan-configuration.ts
apps/api/src/platform/platform.controller.ts
apps/api/src/platform/platform.service.spec.ts
apps/api/src/vendors/vendors.service.spec.ts
apps/web/src/app/activate/page.tsx
apps/web/src/app/employee/profile/page.tsx
apps/web/src/app/leave/apply/page.tsx
apps/web/src/app/platform/layout.tsx
apps/web/src/app/platform/plans/page.tsx
apps/web/src/app/platform/settings/page.tsx
apps/web/src/app/profile/page.tsx
apps/web/src/app/reset-password/page.tsx
apps/web/src/app/settings/page.tsx
apps/web/src/app/settings/roles/page.tsx
apps/web/src/components/dashboard/DashboardSubscriptionBar.tsx
apps/web/src/components/layout/AppShell.tsx
apps/web/src/components/layout/Sidebar.tsx
apps/web/src/components/navigation/HrNav.tsx
apps/web/src/components/navigation/OrganizationNav.tsx
apps/web/src/components/navigation/PlatformNav.tsx
apps/web/src/layouts/EmployeeLayout.tsx
apps/web/src/layouts/HrManagerLayout.tsx
apps/web/src/layouts/OrganizationAdminLayout.tsx
apps/web/src/layouts/PlatformAdminLayout.tsx
apps/web/src/lib/platform.ts
audit-report/PRODUCTION_AUDIT_PROGRESS.md
audit-report/PRODUCTION_READINESS_REPORT.md
```

These untracked (`??`) paths were also present:

```text
apps/api/prisma/migrations/20261118170000_grant_org_admin_vendor_permissions/
apps/api/src/config/env.validation.spec.ts
apps/api/src/platform/plan-configuration.spec.ts
apps/api/src/services/plan-entitlement.service.spec.ts
audit-report/API_ENDPOINT_INVENTORY.md
audit-report/DATABASE_AUDIT.md
audit-report/DEPLOYMENT_READINESS.md
audit-report/FEATURE_VERIFICATION_MATRIX.md
audit-report/FINAL_RELEASE_CANDIDATE_REPORT.md
audit-report/HRM_CODEBASE_OPTIMIZATION_AUDIT.md
audit-report/LEAVE_TYPES_FIX_EXECUTION_REPORT.md
audit-report/LOG_ERROR_REPORT.md
audit-report/PERFORMANCE_REPORT.md
audit-report/PRODUCTION_READINESS_AUDIT.md
audit-report/REMAINING_WORK.md
audit-report/SECURITY_AUDIT.md
audit-report/SPRINT_BASELINE.md
audit-report/SPRINT_PART_1.md
audit-report/SPRINT_PART_2_TENANT_SECURITY.md
audit-report/SPRINT_PART_3_AUTH_SECURITY.md
audit-report/SPRINT_PART_4_DATABASE_RECOVERY.md
audit-report/SPRINT_PART_5_E2E_INTEGRATIONS.md
```

Ignored generated outputs include `packages/shared/dist` and `apps/web/.next-release-candidate`; the latter is the successful isolated web build output. The temporary tracked type-reference changes from that build were restored.

## Final decision

# NOT READY FOR DEPLOYMENT
