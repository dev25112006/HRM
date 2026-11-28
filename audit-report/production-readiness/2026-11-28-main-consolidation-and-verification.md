# Main Consolidation and Local Verification

**Date:** 2026-11-28 (Asia/Kolkata)
**Branch:** `main`
**Scope:** Consolidate reviewed application and recovery history, integrate verified import/report changes, repair the local permission catalog gap, and verify local runtime behavior.

## Consolidation and changes

- Merged `origin/staging` into `main` as `a565a49`. This brings in the application foundation and committed database recovery fixes, including the provisioning migration correction that removes its UTF-8 BOM.
- Merged `origin/vercel-preview` into `main` as `e9a75f4`, including deployment preparation and security changes.
- Brought over the Desktop worktree's employee CSV/XLSX preview/import and reporting changes, without changing that worktree. Its uncommitted `.env` and local credentials were not copied.
- Added `20261128150000_seed_core_access_permissions`. Review of the migration history and the local seed exposed missing core employee, attendance, vendor, settings, and platform permission catalog entries. The forward-only migration inserts definitions idempotently and grants only the corresponding default roles. It does not update or delete application rows.
- Fixed the guarded demo seed's root `.env` lookup. It previously resolved to `apps/.env`, so seeding stopped before database writes.
- Moved CI triggers to `main`, added `.pnpm-store/` to `.gitignore`, completed the attendance storage setting in the production example, and clarified monorepo deployment commands.
- Copied the database recovery audit reports into `audit-report/production-readiness/`. The database-recovery worktree remains untouched. No branches, worktrees, containers, volumes, or backups were deleted.

## Local setup and verification

| Check | Result |
| --- | --- |
| `pnpm install --frozen-lockfile --offline=false --store-dir .pnpm-store` | Passed; 853 packages installed. Runtime Node is `24.22.0`, while the repo pins `24.22.1` (warning only). |
| Prisma validation and client generation | Passed with Prisma 6.19.3. |
| Local PostgreSQL | Passed. Reused the already healthy `hrm-main-worktree-postgres-1` container and its existing worktree volume, mapped to localhost port 15432. Read-only preflight found an empty `hrm_dev` database with no tables or migration ledger. Other PostgreSQL services and containers were left untouched. |
| Local migrations | Passed. Prisma applied all 22 consolidated migrations plus `20261128150000_seed_core_access_permissions`; `pnpm db:migrate:status` then reported 23 migrations and “Database schema is up to date.” |
| Safe development seed | Passed after the permission migration. Created synthetic platform admin, organization admin, HR manager, employee, and vendor demo data in local `hrm_dev`. Random passwords are kept only in ignored local files `.dev-account` and `apps/api/.env.demo-accounts.local`. |
| API build | Passed: `pnpm --filter @hrm/api build`. |
| Workspace typechecks | Passed after building `@hrm/shared`; `pnpm -r --workspace-concurrency=1 typecheck`. API typecheck also passed after the seed path fix. |
| Web production build | Passed with a one-command placeholder `NEXT_PUBLIC_API_BASE_URL=https://api.example.invalid`. Production builds reject HTTP localhost origins; the placeholder is not a deployable API URL. |
| API unit tests | Passed in the final run: 51 suites / 497 tests. |
| API lint | Exit 0, 0 errors and 291 warnings. |
| Live health and role smoke checks | Passed. `/health` returned `ok`; `/health/readiness` returned ready with database and required commerce/subscription schema checks true. Employee login returned 201, employee list returned 200, employee create was denied with 403. Platform admin login returned 201 and platform organizations returned 200. HR Manager read checks for attendance reports, vendors, leave types, recruitment dashboard, and payroll periods all returned 200. |
| Frontend runtime | Passed. Next.js development server is running at `http://localhost:3000` and the homepage returned 200. API is running at `http://localhost:4000`. |
| Live tenant-isolation and write-workflow checks | Not fully covered. The local smoke data contains one demo organization; cross-tenant denial and create/approve/payroll write workflows were not exercised. |

The first offline install failed because the pnpm cache lacked a package; the subsequent online install into the workspace-local store passed. Prisma's schema engine and Next.js worker need process access that is denied inside the sandbox, so those verification commands were run with the approved local execution path.

An unused PostgreSQL data directory created during an initial isolated-start attempt remains under the system temp directory. It never started or accepted connections; the existing worktree container above was used for development. It was retained.

## Production readiness and deployment

**Deployment decision: blocked; no production deployment or production migration was run.** The recovery reports document eight checksum mismatches on already-applied production migrations, an unresolved failed provisioning migration, and missing permission rows. They require reconciliation against the exact deployed migration artifact, SQL/order review, and a fresh verified backup before production writes. The new permission migration was applied locally only.

The repository contains deployment guidance but no checked-in `render.yaml` or `vercel.json`. No authenticated Render or Vercel service settings were available to inspect. The actual API URL, Render database URL, CORS origin, cookie topology, secret values, durable disk, and provider backup configuration remain unverified. No deployment was attempted, and there is no production URL to share.

## Remaining gates

1. Reconcile the production migration checksums and failed-migration state against the exact deployed artifact; verify a fresh backup, then review the SQL sequence including the new permission migration before any production write.
2. Confirm the real Vercel and Render project settings and secret-manager values, including the final HTTPS API origin, exact CORS origin, cookie same-site policy, database URL, and private durable storage mount.
3. Complete cross-tenant isolation and write-workflow checks against isolated data; rerun CI on `main` with the pinned Node `24.22.1`.
4. Deploy only after those gates clear, then verify production readiness and frontend/API connectivity and record the resulting URL.
