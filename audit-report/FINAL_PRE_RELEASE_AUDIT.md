# Final Pre-Release Audit — People Pilot HRM

Audit date: 2026-11-20 (Asia/Kolkata)
Scope: current local worktree at `C:\Users\akash\OneDrive\Desktop\HRM software`
Method: static inspection and local checks only. No database connection, migration, seed, bootstrap, deployment, external service call, credential generation, or paid resource action was performed.

## 1. Executive Summary

The current worktree is **not ready for staging review**. A tracked `.dev-account-2` file contains an email/password pair with a non-placeholder password field, and ignored `api-live.log` contains many non-placeholder password/token-shaped values. Whether either credential is active is not established. Treat these as exposed until an authorized owner verifies and rotates/revokes them. Values are intentionally omitted from this report.

Static and local verification had good coverage: Prisma schema validation passed without connecting to a database; API typecheck and all 451 API tests passed; web typecheck and both API/web lint commands completed (warnings remain); shared typecheck passed. The web production build failed with Windows `spawn EPERM`. API build was skipped because its `nest-cli.json` sets `deleteOutDir: true` and an existing `apps/api/dist` directory is present. No schema-to-live-database or release-candidate verification was possible.

The tree also contains a large unreviewed set of existing user changes (100 modified tracked paths and 66 untracked status paths at audit start). This report does not stage or classify each application change as release-approved. Review ownership and inclusion before preparing a release commit.

## 2. Current Git Branch and HEAD

- Branch: `staging`
- HEAD: `3e34316b6dd991e02eee89b8e03b6366457e7041`
- All observed changes were unstaged; no staged paths, deletions, or renames were present.
- No commit, reset, rebase, stash, cherry-pick, or push was performed.

## 3. Worktree Change Inventory

At initial inventory, `git status --short` contained 100 modified tracked paths and 66 untracked paths/directories. `git diff --shortstat` reported 100 files changed, 2,818 insertions, and 785 deletions. There were no staged changes, deleted paths, or renames. The report itself is an additional new untracked file.

Tracked changes span API auth/configuration, attendance, commerce/PayU, provisioning, subscription and plan logic, HR modules, web routes/components/layouts, package scripts/configuration, environment examples, and existing audit documentation. Untracked code includes API tests and staging/bootstrap/provisioning implementation; two Prisma migrations; a CI workflow; and audit/deployment reports. These are preserved but have not all been individually approved for release.

## 4. Unexpected and Untracked Files

Untracked application files are concentrated in `apps/api/src/staging/`, new focused API tests, `apps/api/src/dev/seed-subscription-demos.ts`, two permission migrations, and `.github/workflows/ci.yml`. These appear related to the recent staging and release-preparation work; confirm intended ownership and release inclusion.

`audit-report/` contains numerous new audit/review documents plus `SPRINT_PART_8_LINUX_BUILD_OUTPUTS/` and `SPRINT_PART_9_CI_OUTPUTS/`. Review the output directories and reports for ownership, accurate logs, and whether they belong in source control. The worktree also has ignored generated directories: API `dist`/`dist-dev`, shared `dist`, and multiple Next outputs. Existing root ignored logs include `api-live.log`, other API/web logs, `qa_next_build.log`, and `query.sql`. They are local artifacts, not Git changes; the two credential-bearing candidates described below require immediate owner review. No claim is made that all ignored files are necessary or safe to retain.

## 5. Secret and Security Findings

**BLOCKER — tracked plaintext credential candidate:** `.dev-account-2:2` has a `password` field with a non-placeholder value. `.dev-account-2` is tracked by Git and is not ignored. The associated email field is also present. Credential activity and account environment are unverified. Treat it as exposed: an authorized account owner should rotate the password and invalidate sessions as appropriate. Remove the file from future history/releases through a reviewed Git hygiene process; do not merely delete a working copy and assume prior history is clean. No value is reproduced here.

**HIGH — ignored log credential candidates:** ignored root `api-live.log` contains 64 non-placeholder password-shaped matches and 32 non-placeholder token-shaped matches (matching at multiple line numbers). It is ignored by Git. Static pattern inspection cannot determine whether these are active secrets, test values, or request/debug payloads. Treat them as exposed until verified; rotate/revoke any active credentials or sessions and inspect the logger/source that emitted them. Do not distribute the log. Values are withheld.

The ignored root `.env` includes local development configuration and targets `hrm_dev`; it was not used to connect. Local demo/test environment files are ignored. `.env.example` and `.env.production.example` are examples; they contain placeholders/template fields rather than verified provider configuration. No secrets were printed. `apps/web/.env.local` contains local API configuration only; do not reuse local files for staging/production.

`.gitignore` excludes standard `.env` files, local env files, `*.log`, build output, and the explicitly named local staging credentials file. It does not ignore `.dev-account-2` or several common certificate/database dump extensions; add narrowly scoped protections after reviewing the repository's intended fixture files. No private-key header was observed in the prior safe scan. `NEXT_PUBLIC_` values inspected are public URLs/configuration; keep payment/JWT/storage/email/database values server-only.

Static code review found scrypt password hashing with timing-safe comparisons and a legacy SHA-256 hash verification path in `apps/api/src/auth/crypto.ts`; determine whether legacy accounts are upgraded on successful authentication before production. JWT verification checks signature and payload expiration/shape; `JwtAuthGuard` resolves active users, sessions and current organization membership/role grants from the database on authenticated requests. Production environment validation requires HTTPS exact-origin CORS values, an explicit cookie SameSite mode, email provider configuration, storage keys/paths, and explicit payment mode. These controls are statically present, not security-penetration tested. There are 287 API lint warnings and web lint warnings; warning inventory should be triaged.

## 6. Database and Migration Safety

`pnpm --filter @hrm/api prisma:validate` passed: “The schema at prisma\\schema.prisma is valid.” Prisma validation did not connect to a database. No migration status was requested or retrieved, and no database target was accessed.

Static inventory found 20 ordered migration directories from `01_init_hrm_foundation` through `20261120100000_platform_plan_management_permission`. The scan found no `DROP TABLE`, `DROP COLUMN`, `TRUNCATE`, or `DELETE FROM` statements. The reviewed billing migration adds order/event structures, indexes, foreign keys, and subscription permission/catalog records; the latest permission migrations grant their specifically named permissions. This is a static SQL review only: existing-data compatibility, locking/duration, historical migration ordering, applied status, and schema/history consistency against any database remain **NOT VERIFIED**. The newly added permission migrations must be reviewed and explicitly included/excluded by the release owner. Do not infer migration application from schema validation.

The staging bootstrap's guard code and tests exist under `apps/api/src/staging/`; static checks and staging-safety unit tests passed as part of the API suite. Its staging target/CA pinning and marker semantics have not been exercised against a database. Bootstrap, demo provisioning, migration deployment, and live table/index checks remain NOT RUN.

## 7. Authentication and Multi-Tenancy

Static inspection confirmed the JWT guard checks active user/session state and resolves organization membership and role permissions server-side. Tenant-facing services and document/attendance storage have tenant-aware paths and tests, and API service/guard test suites passed. Subscription access and seat entitlement guards are present. This does not prove every endpoint, nested identifier, export, file path, or concurrent mutation is tenant-safe in a deployed database. Two-tenant end-to-end testing remains required.

Password reset uses token-specific service logic and its focused API suite passed. Actual email delivery, rate limiting under distributed instances, browser cookie/CORS/CSRF behavior, and live session revocation were not exercised. Legacy SHA-256 password verification remains a security follow-up until upgrade/removal policy is confirmed.

## 8. Subscription and Payment Readiness

The API implements catalog-based monthly INR plans, server-side order amount calculation, idempotency keys, PayU request/response hash helpers, server-side payment verification, and subscription provisioning/outbox logic. Relevant commerce, payment hash, authorization, scheduled billing, plan configuration, entitlement, and provisioning specs passed as part of the full API suite. No real or sandbox payment was initiated.

Professional/Enterprise prices and seat/module limits are represented in plan/configuration and demo provisioning code; actual catalog state and live plan entitlements were not verified. Pending invitation seat reservation, concurrency behavior, scheduled changes, renewals, cancellations, failed callback recovery, provider webhook delivery, and replay/idempotency require staging integration tests. Automatic renewal/refunds are not established as supported. Do not enable PayU production until secrets, callback verification, provider-side verification, idempotency, and provisioning have passed staging checks.

## 9. HRM Module Readiness

API unit tests passed for attendance, leave, recruitment, payroll, employees, documents, vendors, and reports. Static code exists for those modules. Tests do not establish complete user journeys, browser behavior, production authorization coverage, report/export leakage, background processing, real file persistence, email delivery, or payroll correctness against customer data. Treat those modules as NOT VERIFIED for release until role-specific staging journeys and tenant isolation tests are completed.

## 10. Staging Provisioning Safety

CLI-only bootstrap and demo provisioning sources and staging safety specs exist. They are not public HTTP routes by static source inspection. The API suite includes `staging-safety.spec.ts` and `provisioning.staging.spec.ts`; staging safety and provisioning test cases passed. The checks were unit-level and did not execute a CLI, connect to a database, create credentials, or provision demo tenants. The identity checks, TLS certificate verification, one-time marker and idempotency remain NOT VERIFIED against a newly provisioned staging database. Never run the commands until an isolated empty staging target is separately provisioned and verified.

## 11. Vercel Configuration

The web app is `apps/web`, Next.js 15.5.28, with workspace dependency `@hrm/shared`. The staging guide specifies Vercel root `apps/web`, pnpm workspace inclusion, `pnpm install --frozen-lockfile`, shared package build followed by `pnpm --filter @hrm/web build`, standard `.next` output with `HRM_NEXT_DIST_DIR=.next`, and Preview/Production separation for public API/site URLs. These commands match package scripts, but Vercel has not been configured or built remotely. `NEXT_PUBLIC_API_BASE_URL` is required and validated as an HTTPS origin for non-development builds. `NEXT_PUBLIC_URL` use and exact page-specific build-time needs should be checked against actual release env values. Do not place backend credentials in any `NEXT_PUBLIC_` variable.

The local web production build attempt used a disposable HTTPS placeholder API origin and an isolated output directory; Next.js failed with Windows `spawn EPERM` during optimized build startup. The isolated directory created by this audit was removed. The existing `.next-production` output was preserved.

## 12. Render Configuration

Package scripts confirm API build `node scripts/prisma.cjs generate-if-needed && nest build` and production start `node dist/main`. CI/deployment documentation requires building `@hrm/shared` before API compilation. Health routes are public `/health` and `/health/readiness`; readiness performs database/schema checks and is not an independent liveness check. Production validation requires explicit `NODE_ENV=production`, `DEPLOYMENT_ENV`, payment mode, secure cookie/CORS setup, email provider values, durable absolute document/attendance storage paths, and encryption keys. The guide recommends one API instance because uploaded files are on local persistent disk and outbox/distributed coordination have not been validated.

API build was **NOT RUN**: `apps/api/nest-cli.json` sets `deleteOutDir: true`, and `apps/api/dist` already exists with generated output; running the package build could replace those artifacts. API typecheck passed. No Render service, disk mount, health check, or runtime startup was exercised.

## 13. PostgreSQL and TLS Configuration

Prisma is pinned at 6.19.3 in the API package and `schema.prisma` uses PostgreSQL. Prisma schema validation passed. The staging guide requires a new isolated `peoplepilot_staging` database, unique staging credentials, a pinned host/port, strict verified TLS and CA digest, and forbids `hrm_dev`/production. No database was contacted. The staging target's provider identity, PostgreSQL version, certificate chain, URL, and CA pin have not been provisioned or verified. Live migration status/schema parity is therefore NOT VERIFIED.

The staging guide describes an external TLS database endpoint and CA verification; provider-supported TLS semantics and the runtime Prisma engine must be validated against the actual provider certificate before use. No connection URL or credentials are included here.

## 14. Environment Variable Consistency

API validation in `apps/api/src/config/env.validation.ts` checks core database/JWT inputs, production deployment identity, payment mode, HTTPS production origins, email, storage directories/keys, and PayU requirements. `.env.production.example` does not fully enumerate production-required fields (including explicit storage/cookie settings and optional provider endpoint fields); the production checklist correctly tells operators to compare it against validation. Do not copy the example unchanged. Required staging/production variables and values must be configured in provider secret stores, never committed.

The local `.env` is explicitly not a staging target and points to forbidden `hrm_dev`; it was not used. The `hrm_dev` local target is excluded from this audit's verification. Environment key completeness is a documentation gap, not a request to alter secret-bearing local files; add a reviewed secret-free template update before release.

## 15. Build, Typecheck, Lint and Test Results

| Check | Result | Evidence / limitation |
|---|---|---|
| API typecheck | **PASS** | `pnpm --filter @hrm/api typecheck` exited 0. |
| API build | **NOT RUN** | `nest build` has `deleteOutDir: true`; existing `apps/api/dist` was preserved. |
| API lint | **PASS WITH WARNINGS** | `pnpm --filter @hrm/api lint` exited 0; 287 warnings, 0 errors. |
| API tests | **PASS** | `pnpm --filter @hrm/api test -- --runInBand`: 45 suites, 451 tests passed. |
| Web typecheck | **PASS** | `pnpm --filter @hrm/web exec tsc --noEmit --incremental false` exited 0; existing tsbuildinfo preserved. |
| Web production build | **FAIL** | `pnpm --filter @hrm/web build` with isolated output and safe placeholder API origin failed at Next startup: `spawn EPERM` (Windows). |
| Web lint | **PASS WITH WARNINGS** | `pnpm --filter @hrm/web lint` first required the production-build API URL; rerun with a non-routable HTTPS placeholder exited 0 with unused variable, image, and hook-dependency warnings. `next lint` also reports deprecation. |
| Shared typecheck | **PASS** | `pnpm --filter @hrm/shared typecheck` exited 0. |
| Shared tests | **NO TESTS** | Script exited 0 after printing “no tests yet.” |
| Prisma schema validation | **PASS** | `pnpm --filter @hrm/api prisma:validate`; schema valid, no DB connection. |
| `git diff --check` | **PASS** | Exit 0; Git emitted LF-to-CRLF conversion warnings for existing modified files. |

The repository's CI workflow requests Linux build/test verification, but no hosted CI was triggered. Linux/OpenSSL Prisma engine compatibility remains unverified for this worktree.

## 16. Infrastructure and Scalability Limitations

- Current document and attendance storage uses private local filesystem paths; a single API instance with durable private disk is required unless shared object storage is implemented and tested.
- Distributed/shared rate limiting is not verified; multiple API replicas can weaken process-local controls.
- Email provider configuration is required in production; actual delivery, bounce, and retry behavior were not tested. The guide states automated invitation email is not available.
- Production HTTPS, exact CORS origins, secure cookie SameSite policy, proxy behavior, and real domain redirects require provider/browser verification.
- Outbox processing is implemented in the API service; concurrent workers/replicas and shutdown behavior need staging validation.
- Backup/PITR, restore testing, storage-key escrow/rotation, monitoring/alerting, and cost estimates remain operator/provider decisions.
- Sentry DSN is documented as not wired to inspected source; do not assume error tracking is active.

## 17. Issues Fixed During Audit

No application, environment, credential, migration, or deployment configuration was changed during this audit. The only new artifact is this report. The temporary isolated Next build output directory created by the failed build attempt was removed after verifying it was the exact new audit-only path; pre-existing build directories and worktree files were preserved.

## 18. Outstanding Issues

1. **BLOCKER:** Resolve `.dev-account-2` tracked plaintext credential candidate: owner verifies account, rotates/revokes, and handles history cleanup through a reviewed process.
2. **HIGH:** Investigate `api-live.log` password/token-shaped values; revoke active credentials/sessions and review logging exposure. The file remains untouched.
3. **BLOCKER:** Resolve Windows web build `spawn EPERM` in a clean supported environment and obtain successful production build evidence.
4. **HIGH:** Obtain API build evidence on a safe clean checkout/CI runner without overwriting this worktree's existing `dist` artifacts.
5. **HIGH:** Review all 100 modified tracked paths, 66 untracked paths/directories, two migrations, CI workflow, and report/output artifacts for ownership and release inclusion.
6. **HIGH:** Complete migration review and apply only to an explicitly provisioned isolated staging database after target/TLS/empty-state checks; verify status and schema afterward.
7. **MEDIUM:** Reconcile `.env.production.example` with production validation and align Node pin versions across staging/production docs (the staging guide and production checklist differ).
8. **MEDIUM:** Triage API/web lint warnings, especially unused code and React hook dependencies; migrate away from deprecated `next lint`.
9. **MEDIUM:** Execute two-tenant/security, browser cookie/CORS, private file storage, email, PayU sandbox, subscription/seat, and complete HRM workflows in staging.

## 19. Manual Verification Required

- Have the credential owner verify the tracked account and ignored log contents, rotate/revoke any active secrets, and approve a Git history hygiene plan.
- On a clean/reviewed Linux release SHA, run the CI build including shared build, Prisma client generation, API/web builds, lint, typechecks and tests; capture hosted CI evidence.
- Review and approve each changed/untracked implementation, report, log/output artifact and migration. Do not include the current entire worktree blindly.
- Provision a newly created empty staging database only after owner approval; verify provider resource identity, database name, host/port pin, TLS/CA validation, credentials uniqueness and no copied production data before migration.
- Against staging only, deploy migrations, check status/schema/indexes, bootstrap the first admin, verify plan catalog/limits, and provision demo users only after those gates.
- Complete end-to-end role, tenant-isolation, HRM, file-storage, email, PayU sandbox callback, password-reset and subscription smoke tests. Never represent these as passed before execution.
- Configure and verify provider secrets, private durable storage, backups/restores, HTTPS domains, CORS/cookies, health probes, monitoring and rollback procedures.

## 20. Final Release Recommendation

**NOT READY FOR STAGING**

This is a readiness decision, not a deployment result. Resolve the credential exposure candidates, obtain clean Linux API/web build evidence, review the extensive worktree and migrations, and verify the isolated staging database/runtime gates before requesting a new staging review.
