# Test and check results

All commands below ran from the repository root on 2026-11-28 local client date. No database, migration, production endpoint, deployment, or destructive test was run.

| Command | Result | Notes |
| --- | --- | --- |
| `pnpm --filter @hrm/api typecheck` | Pass | `tsc -p tsconfig.build.json --noEmit`; exited successfully. |
| `pnpm --filter @hrm/web typecheck` | Pass | `tsc --noEmit`; exited successfully. |
| `pnpm --filter @hrm/api test -- --runInBand` | Pass | 35 suites, 310 tests passed; exit code 0, ~117.5 seconds. Unit tests only. |
| `pnpm --filter @hrm/api lint` | Fail | ESLint exits 1: 1 error and 260 warnings. Error is `@typescript-eslint/no-empty-object-type` in `apps/api/src/vendors/vendors.service.ts:431`. |
| `pnpm --filter @hrm/web lint` | Pass with warnings | `next lint` exits 0; deprecated command warning plus unused imports/variables, missing React Hook dependencies and `<img>` performance warnings. |
| `pnpm --filter @hrm/api build` | Fail / environment blocked | Prisma generate could not fetch schema engine; request to `binaries.prisma.sh` failed with `ECONNREFUSED 127.0.0.1:9`. Nest compile did not run. |
| `pnpm --filter @hrm/web build` | Fail / environment blocked | Next 15.5.28 began optimized production build, then failed with `spawn EPERM`. |

## Commands intentionally not run

- No `prisma migrate deploy/dev/reset/resolve`, `db push/pull`, migration status/diff, SQL, seed, or database connection command was run. This follows the explicit database safety boundary.
- No production API/browser/database connectivity test, webhook payment, external email delivery, Vercel/Render deployment, backup, or restore was performed.
- No `pnpm audit`/network vulnerability scan was run because network access is restricted; dependency vulnerability state remains unknown.
- No frontend tests exist in package scripts beyond a placeholder `echo "no tests yet" && exit 0`; no browser E2E or visual QA was run.
- `apps/api/test/e2e/hrms.e2e-spec.ts` exists but the default Jest command discovered only unit suites (`src/**/*.spec.ts`); no E2E command was run because it may require external/database setup. Database migration tests and multi-tenant isolation integration tests are absent from observed coverage.

## Interpretation

Passing type checks and API unit tests are useful evidence but do not establish deployment readiness. Build failures are environmental as observed, yet they prevent claiming a working release build. The API lint failure is a code-quality gate that should be fixed before launch.
