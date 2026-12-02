# Release Candidate Review

Date: 2026-11-18  
Repository: `C:\Users\akash\OneDrive\Desktop\HRM software`  
Scope: static review of the current worktree, workflow and migration plus safe local checks. No application source was edited by this review. This review report is the only file created.

## Executive summary

The current candidate has useful security and compatibility changes, and the current local API unit suite, typechecks, shared build and both lints completed successfully. Static checks support the new CI file's YAML structure and migration idempotency. No React Router imports remain in application/workspace source, and a value-safe scan found only placeholder/empty values for sensitive assignments in `.env.example`.

This is **not ready for deployment**. The new GitHub workflow has not been run on GitHub and has no integration or browser E2E jobs. The current registry audit was blocked by network refusal; the latest available complete audit report still documents three high `picomatch` affected-version findings in development tooling. Tenant isolation, live cookie behavior, backup restore, email delivery, PayU sandbox callbacks and the actual deployment environment are not proven by this review. Prior audit documents contain historical findings that conflict with later reports and should not be used without their timestamps and limitations.

### Severity counts

- Critical: **0**
- High: **1 grouped finding** — one `picomatch` GHSA affecting three installed versions in the development dependency graph.
- Medium: **2** — GitHub CI is untriggered and lacks integration/E2E coverage; production recovery/provider/deployment evidence remains absent.
- Low: **2** — no workflow dependency cache; lint warning/deprecation debt remains.

These are review finding groups, not a fresh registry-derived advisory count. The current audit command could not contact the registry.

## Findings

### High

1. **Development dependency advisory remains unresolved.** `audit-report/DEVELOPMENT_DEPENDENCY_SECURITY.md:17-31` documents GHSA-fc5q-39xc-vjpf affecting `picomatch@2.3.2`, `4.0.4`, and `4.0.7`, with no patched registry version reported at the time of that audit. The report traces the packages to development tools rather than runtime dependencies. `pnpm audit` in this review exited 1 because the registry endpoint was refused; it did not establish the advisory's current status. Keep untrusted PR execution isolated from privileged secrets and rerun the audit from a network-enabled environment.

### Medium

1. **CI evidence is static/local, not a hosted workflow run.** `.github/workflows/ci.yml:3-4, 21-22` has the requested staging push/PR triggers and Ubuntu 24.04 runner. The workflow defines no integration DB/service, browser E2E, or external provider test. It uses a dummy localhost `DATABASE_URL` and does not run migrations. GitHub Actions has not executed this workflow.
2. **Production release gates remain unproven.** The historical `audit-report/FINAL_RELEASE_CANDIDATE_REPORT.md:31-81` records the Windows Prisma API build lock failure and absent tenant E2E, recovery, provider and deployment evidence. Later `SPRINT_PART_8_LINUX_BUILD.md`/`SPRINT_PART_9_CI.md` record a clean Linux build/test on a sanitized snapshot, but Part 9 explicitly says the GitHub workflow and actual Render runtime were not verified. No production data or database was touched in this review.

### Low

1. **No dependency cache in CI.** The workflow performs a frozen install (`ci.yml:55-56`) but has no pnpm cache configuration. This affects build time/reproducibility efficiency, not correctness.
2. **Lint debt and deprecated web lint script.** Current API lint exits 0 with 262 warnings. Web lint exits 0 and reports `next lint` deprecation plus unused values, hook dependency warnings and image optimization warnings. `apps/web/package.json:9` still invokes `next lint`.

## CI workflow assessment

Reviewed [`.github/workflows/ci.yml`](../.github/workflows/ci.yml).

- `python`/PyYAML structural assertion: **exit 0**; confirmed `push` and `pull_request` triggers and expected job/runner/steps.
- `pnpm exec prettier --check .github/workflows/ci.yml`: **exit 0**.
- Triggers target `staging`; runner is `ubuntu-24.04`; Node is `20.19.5`; root `package.json:32` pins pnpm `10.5.2` and CI activates that exact version.
- Steps include OpenSSL 3 installation/check, frozen dependency install, shared package build/output checks, Prisma generation/platform target check, API and web production builds, API/web typechecks, and serial API unit tests.
- Workflow references no repository secrets. Its `DATABASE_URL` is a dummy localhost URL only; there is no PostgreSQL service. It does not run migrations.
- Failed runs upload `ci-logs/` for seven days. Current CI job is single-job and no cache is configured.
- `actions/checkout@v6`, `actions/setup-node@v7`, and `actions/upload-artifact@v7` are present. Their availability/behavior was not established by a hosted run.
- The workflow is untracked in this worktree and has not been triggered. YAML/prettier checks do not prove GitHub Actions runtime validity.

## Migration safety assessment

Reviewed [`apps/api/prisma/migrations/20261118170000_grant_org_admin_vendor_permissions/migration.sql`](../apps/api/prisma/migrations/20261118170000_grant_org_admin_vendor_permissions/migration.sql).

- It selects only roles whose scope is `ORGANIZATION`, whose `organizationId` is non-null, and whose key is `org_admin` (`migration.sql:5-9`). It inserts only the `vendors.view` and `vendors.manage` permission links.
- Schema evidence: `apps/api/prisma/schema.prisma:21-24` defines `ORGANIZATION`; `schema.prisma:251-258` defines `RolePermission` composite primary key `(roleId, permissionId)`. The migration's `ON CONFLICT ("roleId", "permissionId") DO NOTHING` is consistent with that key.
- Prerequisite permission rows are inserted by `20261115120000_vendor_management_settings/migration.sql:48-49`; the immediately preceding vendor grants migration uses the same role-permission conflict strategy.
- The statement is additive and repeatable; no destructive DDL or row deletion is present. It was **not executed** and the database's applied migration state is unknown. SQL was not checked against a live or isolated database in this review.
- Operational question: this backfills existing organization-admin role records. Confirm that new organization creation/default-role provisioning also grants these links, or that `vendors.service.ts:22`'s explicit `org_admin` bypass is the intended authorization source while navigation relies on the persisted permission. This was not verified end to end.

## Dependency compatibility assessment

Reviewed root/workspace manifests and `pnpm-lock.yaml`.

- API Zod changed from `^3.23.8` to `^4.6.6` (lock: `4.6.7`): a major upgrade. Environment validation uses Zod enums/coercion/refinement/safeParse. Current API typecheck and env validation/unit tests passed, and archived Part 9 Linux output records a build pass for a sanitized snapshot. Still review Zod 4 behavior for validation edge cases before release.
- `deepmerge-ts` override moved 7.x to 8.0.2, `glob` 13.x to 14.0.2 and `minimatch` 10.x to 11.0.1; these are major changes scoped to selected tooling/transitive edges. The archived Linux verification passed build/test/typechecks after those changes. No direct application imports were identified in the prior dependency report.
- `multer` 2.4.x to 2.5.0 is a minor runtime dependency update; request upload/error behavior still warrants focused upload boundary tests. PostCSS remains major 8 at 8.5.31. `react-router-dom` was removed from the web manifest; source scan `rg -n 'react-router' apps/web apps/api packages -g '!**/node_modules/**' -g '!**/*.map'` returned exit 1 (no matches).
- Lockfile reflects pnpm-resolved scoped overrides and the removed React Router dependency. The archived Part 8/9 reports record `pnpm install --frozen-lockfile` succeeding on their sanitized snapshot; frozen install was not rerun in this review.
- Fresh `pnpm audit`: **exit 1**, registry endpoint `https://registry.npmjs.org/-/npm/v1/security/audits` failed with `ECONNREFUSED` to configured local proxy `127.0.0.1:9`. No claim of current audit cleanliness is made.

## Security and source review

- **Authentication/cookies:** `apps/api/src/auth/auth.controller.ts:95-115, 148-151, 202-217` applies SameSite, HttpOnly, Secure in production/`none`, and matching cookie paths on clear. It makes persistent cookie lifetimes conditional on `rememberMe`. `AUTH_COOKIE_SAME_SITE` is validated as explicit in production in `apps/api/src/config/env.validation.ts:54-69`. No live browser/cross-domain test was run.
- **CSRF/CORS:** `apps/api/src/common/origin.guard.ts:13-23` allows safe methods and rejects state-changing cookie-authenticated requests missing Origin/Referer. `env.validation.ts:54-69` rejects missing/non-HTTPS/non-exact production origins. These are source/unit-test observations, not deployment proxy/browser evidence.
- **Headers:** `apps/api/src/main.ts:16-26` disables `x-powered-by`, sets nosniff, frame denial, no-referrer, Permissions Policy, restrictive CSP and production HSTS. No HTTP response was inspected.
- **JWT parsing:** `apps/api/src/auth/crypto.ts` validates signature and expected claims/types. There was no live session-expiration or role redirect journey.
- **Sensitive sample configuration:** `.env.example` diff adds only comments and `AUTH_COOKIE_SAME_SITE`; key-only scanner found sensitive assignments placeholder-only or empty. No environment file values were printed. This does not inspect provider dashboard configuration.
- **Tenant isolation:** migration SQL is tenant-role filtered. Application middleware/service behavior was not exercised against two isolated tenant datasets; isolation remains unverified, not PASS.
- **Obvious source regressions:** no broken React Router imports were found. API/web typechecks pass. The document batching change in `apps/api/src/documents/documents.service.ts` constrains both batched queries by organization and employee IDs, but the added raw SQL behavior still lacks a real database integration test. Platform plan module validation uses an explicit allowlist in `apps/api/src/platform/plan-configuration.ts`; endpoint is permission-decorated at `platform.controller.ts:224`.

## Audit report evidence versus assumptions

- `SECURITY_AUDIT.md` and the original Final RC report predate dependency remediation and include production advisory counts that should be considered historical. `SECURITY_DEPENDENCY_REMEDIATION.md` records a later production-only audit exit 0 and the unresolved development advisory state; `DEVELOPMENT_DEPENDENCY_SECURITY.md` records the complete later audit with three high affected `picomatch` versions. These reports are not a substitute for this review's current audit, which was blocked.
- Part 8/9 output logs are evidence of commands succeeding on a sanitized Linux snapshot, not evidence that GitHub ran the current workflow or that a deployed Render service uses the same image/runtime.
- Deployment guide instructions describe target platforms, but no current Vercel/Render project settings, secrets, PostgreSQL SSL parameters, service health checks, backup schedule or restore evidence were inspected. `DEPLOYMENT_GUIDE.md` includes an older generic CI/CD/deploy example in addition to newer release guidance; reconcile that before operational handoff.

## Tests/checks executed in this review

| Command/check | Exit | Result |
|---|---:|---|
| Python/PyYAML workflow assertion | 0 | Syntax parsed; triggers, runner and key steps asserted. |
| `pnpm exec prettier --check .github/workflows/ci.yml` | 0 | Formatting/YAML style passed. |
| `.env.example` sensitive-assignment scanner | 0 | Placeholder-only or empty; values not output. |
| React Router source search | 1 | No matches (expected ripgrep exit for no match). |
| `git diff --check` | 0 | No whitespace errors; Git emitted line-ending conversion warnings. |
| `pnpm --filter @hrm/shared build` | 0 | Shared TypeScript build passed. |
| `pnpm --filter @hrm/api typecheck` | 0 | Passed. |
| `pnpm --filter @hrm/web typecheck` | 0 | Passed. |
| `pnpm --filter @hrm/api lint` | 0 | 262 warnings, 0 errors. |
| `pnpm --filter @hrm/web lint` | 0 | Passed with warnings; `next lint` deprecation noted. |
| `pnpm --filter @hrm/api test --runInBand` | 0 | 38 suites, 346 tests passed. Tests are API unit specs; no integration DB/browser E2E suite ran. One expected retry-path error was logged by a passing commerce service test. |
| `pnpm audit` | 1 | Blocked by registry connection refusal; no current audit result obtained. |

Not run here: API/web production build. The API build script invokes Prisma generation and may replace generated engine artifacts; prior reports document the Windows DLL lock. Part 9 recorded actual API/web production build success on a disposable Linux snapshot with OpenSSL 3, but the current workflow was not executed. No migration, database connection, provider transaction, load test, browser test or deployment action occurred.

## Files safe to stage

No staging was performed. Candidate files that have direct static or automated evidence and can be considered for a later reviewed staging decision:

- `.github/workflows/ci.yml` — parser/Prettier pass; still requires hosted run.
- `apps/api/src/config/env.validation.spec.ts`, `apps/api/src/platform/plan-configuration.spec.ts`, `apps/api/src/services/plan-entitlement.service.spec.ts` — included in passing API suite.
- `audit-report/RELEASE_CANDIDATE_REVIEW.md` — this review report.
- Other audit reports/log artifacts only after checking that their claims, generated contents and retention are intended; raw audit outputs are large and should not be blindly included.

“Candidate” does not mean approved for commit. Most app-source edits and the dependency lockfile deserve normal code review. The migration should not be staged until default-role provisioning behavior and migration application plan are confirmed.

## Files needing further review

- **Migration:** `apps/api/prisma/migrations/20261118170000_grant_org_admin_vendor_permissions/migration.sql` — verify new organization role provisioning and run migration on isolated PostgreSQL before release.
- **Authentication/security:** `apps/api/src/auth/auth.controller.ts`, `auth.service.ts`, `crypto.ts`, `common/origin.guard.ts`, `config/env.validation.ts`, `main.ts`; test actual HTTPS cookie/CSRF behavior through the deployed proxy/domain topology.
- **Performance/data access:** `apps/api/src/documents/documents.service.ts` raw batched SQL and currently uncapped organization listing noted in prior production report.
- **Plan/entitlement UI and API:** `apps/api/src/platform/plan-configuration.ts`, `platform.controller.ts`, `apps/web/src/app/platform/plans/page.tsx` — verify role permission and plan saves in browser/API integration.
- **Dependencies:** root/app `package.json`, `pnpm-lock.yaml`; rerun online audit and consider Zod 4, deepmerge-ts 8, glob 14, minimatch 11 and Multer upload behavior risks.
- **Deployment configuration:** `.env.example`, `DEPLOYMENT_GUIDE.md`, CI workflow; deployment provider dashboard settings remain unknown.
- All remaining modified web layouts/navigation/profile/form pages and audit outputs shown by `git status`; typecheck does not prove their browser navigation or responsive behavior.

## Remaining production blockers

1. Run the current CI workflow on GitHub and address any hosted-runner failures.
2. Obtain a fresh complete `pnpm audit` and `pnpm audit --prod` from a network-enabled environment; resolve or formally risk-accept the remaining development advisory.
3. Execute two-tenant API/integration journeys on a dedicated isolated PostgreSQL database; prove negative cross-tenant access and role permissions.
4. Run browser E2E for the four roles, auth/session/redirect flows and core HR workflows; inspect console/network failures and responsive/light-dark/sidebar behavior.
5. Verify email delivery to a controlled test recipient and complete PayU **sandbox** transaction/callback/signature/status/duplicate handling. Neither is verified here.
6. Confirm Render runtime image and Prisma/OpenSSL libraries; confirm Vercel/Render build/start settings, PostgreSQL SSL, CORS/cookie domains and health checks from actual configuration without revealing secret values.
7. Demonstrate a database backup and restore in an isolated environment; current evidence does not establish recoverability.
8. Review application logs for current runtime/Prisma errors and run safe measured performance/load checks. No fresh runtime log or load measurements were available here.

## Worktree and recommendation

`git status --short` showed existing modifications and untracked files across application source, manifests/lockfile, CI, migration and audit artifacts. `git diff --cached --stat` was empty: nothing is staged. The review created only this report; no commit, push, deployment, migration, database mutation or destructive operation occurred. Git emitted LF-to-CRLF warnings during diff inspection.

Recommended next task: run the reviewed workflow on an isolated staging PR with no privileged secrets, then execute two-tenant API integration and browser E2E against disposable PostgreSQL; in parallel rerun both audits from a network-enabled environment and capture the current results.

## Recommendation

**NOT READY**
