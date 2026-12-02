# Phase 3 — Complete Worktree, Migration and Deployment Review

**Review date:** 2026-11-20  
**Scope:** Read-only review of the existing worktree; no database, migrations, staging, cleanup, or deployment actions were performed.

## Executive summary

The worktree is broad and must not be released with a blanket `git add .`. At the snapshot, there are **100 modified tracked paths, 70 untracked entries, and 0 staged paths**; `git diff --shortstat` reports **100 files changed, 2,819 insertions, and 785 deletions**. There are no staged changes. No files were staged, restored, deleted, reset, stashed, committed, or pushed.

Candidate application changes, focused tests, two additive permission migrations, and CI configuration coexist with numerous reports and saved build/CI output. Release selection needs owner review, especially for deployment reports, historical audit material, dependency-audit output, and the tracked credential file already called out in the Phase 1 report. Do not use a blanket add.

## 1. Complete worktree inventory and classification

The exact path inventory from `git diff --name-only` and `git ls-files --others --exclude-standard` is included at the end of this report. Paths are classified by role below; the inventory itself is read-only and does not imply they should all be released.

### Modified tracked paths

- **Required application change candidates:** root `.env.example`, `.env.production.example`, `.gitignore`, `DEPLOYMENT_GUIDE.md`; `apps/api/package.json`, `apps/api/scripts/dev-watch.cjs`, `apps/api/scripts/prisma.cjs`; API source under attendance, auth, commerce, common, config, documents, employees, platform, provisioning, services, settings, and `main.ts`; `apps/web/next.config.ts`, `apps/web/package.json`, changed pages/components/layouts/navigation, `apps/web/src/lib/auth.ts`, `apps/web/src/lib/platform.ts`, `apps/web/tsconfig.json`; root `package.json` and `pnpm-lock.yaml`.
- **Required test candidates:** modified `*.spec.ts` files in API auth, attendance, commerce, documents, employees, settings, and platform. These should accompany their respective behavior changes after tests pass on the final exact release snapshot.
- **Documentation/report:** `audit-report/PRODUCTION_AUDIT_PROGRESS.md` and `audit-report/PRODUCTION_READINESS_REPORT.md` are modified existing reports. Include only if the owner wants their edits retained in the delivered review record.
- **Potentially unclear ownership:** widespread page/layout branding and formatting changes and modifications to the tracked development credential workflow should be compared with the owner's intended release scope; see the Phase 1 report re `.dev-account-2`.

### Untracked paths

- **Required CI/deployment configuration candidate:** `.github/workflows/ci.yml`.
- **Required migrations (conditional on app changes):** `apps/api/prisma/migrations/20261118170000_grant_org_admin_vendor_permissions/migration.sql` and `apps/api/prisma/migrations/20261120100000_platform_plan_management_permission/migration.sql`.
- **Required application/test candidates:** untracked API DTO/query pagination files and specs, plan configuration and billing helpers/specs, scheduled plan-change helper, subscription authorization/service specs, staging safety/bootstrap/demo provisioning files and specs, env validation spec, entitlement and provisioning specs, and `apps/api/src/dev/seed-subscription-demos.ts`. Exact paths are listed below.
- **Documentation/report:** the untracked Markdown files under `audit-report/` are review/audit history and deployment documentation. They are not runtime files; select only the authoritative current reports/guides. Do not bundle all historical audit material into a deployment artifact by default.
- **Generated evidence/artifact:** `audit-report/SPRINT_PART_8_LINUX_BUILD_OUTPUTS/` and `audit-report/SPRINT_PART_9_CI_OUTPUTS/` hold saved command evidence (`environment.txt`, `summary.tsv`). Treat as generated evidence, not application source; retain only if their provenance and inclusion are wanted.
- **Potentially sensitive/owner approval:** `audit-report/PNPM_AUDIT_DEVELOPMENT_FULL.json` and `.txt` are dependency audit artifacts. Review contents for private package metadata and decide retention before distributing. The previously reported `.dev-account-2` is tracked (not untracked) and requires account owner verification before untracking/removal; this review did not expose its contents.
- **Temporary/debug output:** ignored `api-live.log`, `.next*`, `apps/api/dist`, generated Prisma client, and other ignored build products are not part of the untracked inventory and should not be included. Existing build outputs were not changed by this review.

## 2. Critical code-review findings

### High — production environment template cannot satisfy API validation

`apps/api/src/config/env.validation.ts` requires production `AUTH_COOKIE_SAME_SITE`, `ATTENDANCE_STORAGE_DIR`, and `ATTENDANCE_STORAGE_ENCRYPTION_KEY`; it also requires absolute document and attendance storage paths and a document encryption key. `.env.production.example` currently omits all three attendance/cookie names while listing `DOCUMENT_STORAGE_DIR` and its key. This template is incomplete and can lead to a production service failing closed at startup. Add the required variable names and safe non-secret placeholders/documentation before using it as the deployment checklist. Do not place generated key material in the tracked template.

`.env.example` omits `JWT_SECRET`, which is required in every environment by the same validator. Local setup instructions should include the variable name and generation method without committing a real value.

### Medium — Prisma generation freshness is Windows-specific

`apps/api/scripts/prisma.cjs` checks only `query_engine-windows.dll.node` when deciding whether the generated client is current. On Linux the file is absent, so `generate-if-needed` always falls through to Prisma generation even after CI explicitly generated the client. This appears to be redundant work rather than a correctness or security failure, but it makes Linux builds slower and the freshness check platform-dependent. Use the generator's configured `binaryTargets`/active platform engine naming or check platform-neutral generated-client metadata; cover Windows and Linux in tests before changing it.

### Medium — Vercel lint command needs verification against locked Next version

`apps/web/package.json` defines `lint` as `next lint`, and CI invokes it. The locked Next.js range is `^15.5.0` (the earlier Phase 2 report identifies installed 15.5.28). Confirm the exact command against the frozen lockfile in CI. If the command is unsupported by the actual Next CLI, replace it with the repository's ESLint invocation and preserve the same lint scope. CI has not been triggered by this review.

### Other source review notes

- `CommerceController` marks checkout, payment-session, PayU callbacks, and sandbox endpoints public by design. `CommerceService.completeSandboxPayment` explicitly returns not-found unless provider mode is sandbox and `NODE_ENV` is not production; this review did not observe a production sandbox payment activation path from that endpoint. Payment changes must retain that gate and PayU server-side verification.
- Subscription organization actions in `SubscriptionsController` are scoped from authenticated `req.user.orgId` for checkout and scheduled downgrade/cancellation; platform-only list/get/status routes retain class-level platform role restrictions. The review did not execute API tests or database-backed tenant scenarios in Phase 3.
- Platform plan management remains behind `PlatformGuard` and `platform.plans.manage` in the commerce controller. Do not merge the permission migration independently of the matching authorization code and tests.
- API lint/test/build claims in prior reports are evidence for earlier snapshots only. They do not verify this exact current worktree after all changes.

## 3. Prisma migration review

### `20261118170000_grant_org_admin_vendor_permissions`

- Chronologically precedes the 2026-11-20 migration and follows the repository's timestamp naming convention.
- Inserts existing `vendors.view` and `vendors.manage` permissions into `RolePermission` only for roles with organization scope, non-null `organizationId`, and key `org_admin`.
- Uses `ON CONFLICT (roleId, permissionId) DO NOTHING`; safe to re-run when the declared unique key exists. It does not create permissions, roles, indexes, or foreign keys, so if either permission key is absent this migration silently grants no corresponding mapping.
- No destructive DDL or table-wide data update is present. Tenant limitation is explicit in the role predicate.

### `20261120100000_platform_plan_management_permission`

- Creates the `platform.plans.manage` permission with a fixed UUID and `ON CONFLICT (key) DO NOTHING`, then maps it only to platform-scoped, organization-null `platform_admin` roles, also conflict-safe; wraps both statements in a transaction.
- Additive only: no table drops, column changes, index rebuilds, or existing customer row edits. It does not grant any organization role this platform permission.
- If the key already exists with a different UUID or metadata, the `ON CONFLICT (key)` branch preserves the existing row and the role mapping uses its existing ID; this is a deliberate idempotency behavior. A conflicting role/schema convention could cause migration failure; confirm the live migration ledger only through the approved isolated staging rehearsal, never against `hrm_dev` or production.

### Schema and production-safety limits

The `Role` model has unique `(organizationId,key)` and `(id,organizationId)` constraints and indexes for scope/key/org. The migration inserts into the existing role-permission join table and does not add DDL. The schema output inspected confirms `Permission.key` is unique; validate the join table's `(roleId,permissionId)` unique constraint against the full model definition when preparing the migration PR. No migration was executed and no database was contacted. Because both scripts are additive and narrowly scoped, reviewed SQL itself presents low data-loss/locking risk; ordering/deployment readiness remains unverified until a fresh isolated staging migration run records success.

## 4. CI and deployment configuration

- `.github/workflows/ci.yml` runs on Ubuntu 24.04 for push/PR to `staging`, uses Node `24.22.0`, pnpm `10.5.2`, frozen install, shared build, Prisma client generation/platform check, API build, web build, API/web typechecks, API/web lint, and API tests. It uses a loopback placeholder `DATABASE_URL`; it has no PostgreSQL service and must remain limited to unit/mocked tests. It does not deploy and no hosted CI was triggered here.
- CI should add an explicit `pnpm db:validate` or API `prisma:validate` step. Client generation exercises Prisma schema loading, but an explicit validation step makes schema-validation evidence visible and aligns with the project verification checklist.
- Staging guide commands match package scripts: shared build, API build, `start:prod`, web build, and readiness `/health/readiness`. Health readiness checks database/schema capability; `/health` is liveness. Production checklist also says migrations are a separate approved job and not API startup.
- No `render.yaml` or `vercel.json` is present (the attempted reads returned not found); provider setup is in `audit-report/STAGING_DEPLOYMENT_GUIDE.md`. The guide's Vercel root is `apps/web`, enables inclusion of source outside root, builds shared then web, and uses HTTPS `NEXT_PUBLIC_API_BASE_URL` and `NEXT_PUBLIC_URL`. Render root is repository root; it builds shared/API, starts `pnpm --filter @hrm/api start:prod`, and uses `/health/readiness`. Both guides require private persistent paths for document and attendance storage. No provider resources were created.
- Web `next.config.ts` fails non-development builds unless `NEXT_PUBLIC_API_BASE_URL` is an HTTPS origin with no credentials/path/query/fragment, and uses isolated `.next` output directories. Vercel guide currently specifies `HRM_NEXT_DIST_DIR=.next`, which overrides the production default; confirm preview and production output isolation and do not share a build directory across concurrent environments.
- API's Nest CLI has `deleteOutDir: true`; build must run only in a workspace where replacing `apps/api/dist` is intended. Phase 2 report states the API build was done in an isolated temporary copy, preserving this worktree's existing `dist`.
- Production storage validation requires absolute paths and 64-character hex encryption keys; storage should be attached only to the API service, not the frontend.
- The production checklist says Node 24.22.0, CI pins 24.22.0, staging Render guide pins 24.22.1, and Vercel permits a Node major line. Root `engines` currently accepts Node `>=20` and pnpm `>=9`, while `packageManager` pins pnpm 10.5.2. Adopt Node 24 LTS consistently: CI and Render exact patch pinned together, Vercel 24.x, and a root engine range that rejects unsupported major versions; pin pnpm 10.5.2 in package manager/Corepack and document the same. Node 24 is currently an LTS line ([Node releases](https://nodejs.org/en/about/previous-releases)); provider version controls are described by [Render](https://render.com/docs/node-version) and [Vercel](https://vercel.com/docs/functions/runtimes/node-js/node-js-versions). Patch number should be rechecked when the release branch is cut.

## 5. Environment documentation gaps

| Variable | API validator | `.env.example` | `.env.production.example` | Review |
|---|---|---|---|---|
| `JWT_SECRET` | Required, >=32 chars | Missing | Present | Add name and generation guidance to local template; no secret value. |
| `AUTH_COOKIE_SAME_SITE` | Required explicitly in production | Present | Missing | Add to production template with safe documented choice for actual topology. |
| `ATTENDANCE_STORAGE_DIR` | Required absolute path in production | Present | Missing | Add private persistent mount path placeholder. |
| `ATTENDANCE_STORAGE_ENCRYPTION_KEY` | Required production, 64 hex | Present | Missing | Add name only and owner-generated key guidance. |
| `DOCUMENT_STORAGE_DIR` / `DOCUMENT_STORAGE_ENCRYPTION_KEY` | Required in production (absolute path/key) | Present | Present | Ensure example documents mount and key formats without actual values. |
| `EMAIL_PROVIDER_URL` / `EMAIL_PROVIDER_API_KEY` | Required together in production | Present | Present | Staging/production must use a controlled provider/sink. |
| `PAYMENT_PROVIDER_MODE`, `PAYU_ENV`, merchant config | Production forbids sandbox mode; staging PayU must use test | Present | Present | Preserve validation and use separate sandbox credentials. |
| `NEXT_PUBLIC_API_BASE_URL` | Web production build requires HTTPS origin | Present | Present | Build-time Vercel variable; no secret. |
| `NEXT_PUBLIC_URL` | Used in email redirect paths; not API validator | Missing | Present | Add to `.env.example` or explain in local email configuration. |

The production template also includes demo-mode variable names. Confirm the intended runtime defaults and remove or clearly label demo-only options in production documentation so operators do not enable demo login. No secret-bearing environment values were printed or changed.

## 6. Release selection and owner decisions

### Recommended release candidates

- Application code plus matching tests for the reviewed auth/session, tenant, subscription billing/entitlement, storage, attendance, payment, platform pagination, and plan-management work.
- Both permission migrations, only with the code/tests that depend on their permission records.
- `.github/workflows/ci.yml` after confirming the exact lint command and explicit Prisma validation step.
- Relevant package manifests, lockfile, Prisma wrapper, Next config, env validation, and deployment docs after fixing the template gaps and platform-aware Prisma engine check.

### Recommended exclusions from deployment artifact

- All `audit-report/*.md`, JSON/text audit outputs, and `SPRINT_PART_*_OUTPUTS` evidence directories. They are repository documentation/evidence, not runtime files; decide separately which authoritative guide/report belongs in version control.
- Any ignored logs, generated clients, `dist`, `.next*`, cache or local credential outputs. Do not stage them.
- `.dev-account-2` pending owner confirmation and the manual untracking/rotation decision described by Phase 1. It is currently tracked and should not be distributed in deployment artifacts.

### Owner approval / unclear ownership

- Confirm intended release scope for 100 tracked modifications and 70 untracked entries before staging.
- Confirm whether audit evidence and dependency-audit output should be retained, and inspect distribution safety before sharing.
- Resolve `.dev-account-2` account ownership and rotate/revoke its credentials; remove/untrack only after authorized owner verification. Do not rewrite history as part of this release review.
- Approve a fresh isolated staging database and a separate migration rehearsal before claiming production migration readiness.

## 7. Exact remediation steps

1. Add the missing environment names and no-secret instructions to `.env.example` and `.env.production.example`; keep all existing secret values unchanged.
2. Make the Prisma generated-client check platform-aware and add focused tests for Windows/Linux metadata behavior.
3. Run `pnpm --filter @hrm/web lint` using the frozen dependency tree; correct script only if actual CLI output demonstrates failure.
4. Add explicit Prisma schema validation to CI; rerun local Linux CI-equivalent checks and report actual outputs. Do not trigger hosted CI without authorization.
5. Verify the schema's join-table uniqueness and migration preconditions from checked-in Prisma schema and prior migration sequence; rehearse only after a new isolated staging DB is explicitly provisioned.
6. Compare each release candidate with owner intent. Stage only an approved explicit path list; exclude report/output and credential material unless explicitly selected.
7. Align Node/pnpm policy: Node 24 LTS, exact same Node patch in CI and Render, Vercel 24.x, pnpm 10.5.2. Recheck exact supported patch at release time.
8. After approval, run tests/builds on the exact release candidate, then record staging migration and health evidence. No deployment/migration was performed in this Phase 3 review.

## Appendix A — Exact modified tracked paths

- `.env.example`
- `.env.production.example`
- `.gitignore`
- `DEPLOYMENT_GUIDE.md`
- `apps/api/package.json`
- `apps/api/scripts/dev-watch.cjs`
- `apps/api/scripts/prisma.cjs`
- `apps/api/src/attendance/attendance-evidence.storage.spec.ts`
- `apps/api/src/attendance/attendance-evidence.storage.ts`
- `apps/api/src/attendance/attendance.controller.ts`
- `apps/api/src/attendance/attendance.service.spec.ts`
- `apps/api/src/attendance/attendance.service.ts`
- `apps/api/src/auth/auth.controller.spec.ts`
- `apps/api/src/auth/auth.controller.ts`
- `apps/api/src/auth/auth.service.spec.ts`
- `apps/api/src/auth/auth.service.ts`
- `apps/api/src/auth/crypto.ts`
- `apps/api/src/auth/guards/jwt-auth.guard.spec.ts`
- `apps/api/src/auth/guards/jwt-auth.guard.ts`
- `apps/api/src/auth/password-reset.service.spec.ts`
- `apps/api/src/auth/plan-limit.guard.ts`
- `apps/api/src/auth/subscription-access.guard.spec.ts`
- `apps/api/src/auth/subscription-access.guard.ts`
- `apps/api/src/commerce/commerce.controller.ts`
- `apps/api/src/commerce/commerce.service.spec.ts`
- `apps/api/src/commerce/commerce.service.ts`
- `apps/api/src/commerce/payu.service.spec.ts`
- `apps/api/src/common/origin.guard.spec.ts`
- `apps/api/src/common/origin.guard.ts`
- `apps/api/src/config/env.validation.ts`
- `apps/api/src/dev/seed-demo-accounts.ts`
- `apps/api/src/dev/seed-super-admin-data.ts`
- `apps/api/src/documents/documents.service.spec.ts`
- `apps/api/src/documents/documents.service.ts`
- `apps/api/src/employees/csv-import.spec.ts`
- `apps/api/src/employees/dto/create-employee.dto.ts`
- `apps/api/src/employees/employees.service.spec.ts`
- `apps/api/src/employees/employees.service.ts`
- `apps/api/src/main.ts`
- `apps/api/src/platform/plan-configuration.ts`
- `apps/api/src/platform/platform.controller.ts`
- `apps/api/src/platform/platform.service.spec.ts`
- `apps/api/src/platform/platform.service.ts`
- `apps/api/src/platform/subscriptions.controller.ts`
- `apps/api/src/platform/subscriptions.service.ts`
- `apps/api/src/provisioning/provisioning.service.ts`
- `apps/api/src/services/employee-invitation.service.ts`
- `apps/api/src/services/employee-manual.service.ts`
- `apps/api/src/services/plan-entitlement.service.ts`
- `apps/api/src/settings/settings.service.spec.ts`
- `apps/api/src/vendors/vendors.service.spec.ts`
- `apps/web/next.config.ts`
- `apps/web/package.json`
- `apps/web/src/app/activate/page.tsx`
- `apps/web/src/app/book-demo/page.tsx`
- `apps/web/src/app/change-password/page.tsx`
- `apps/web/src/app/contact/page.tsx`
- `apps/web/src/app/employee/dashboard/page.tsx`
- `apps/web/src/app/employee/profile/page.tsx`
- `apps/web/src/app/features/page.tsx`
- `apps/web/src/app/layout.tsx`
- `apps/web/src/app/leave/apply/page.tsx`
- `apps/web/src/app/login/page.tsx`
- `apps/web/src/app/onboarding/wizard.page.tsx`
- `apps/web/src/app/orders/[orderId]/page.tsx`
- `apps/web/src/app/page.tsx`
- `apps/web/src/app/platform/layout.tsx`
- `apps/web/src/app/platform/organizations/page.tsx`
- `apps/web/src/app/platform/plans/page.tsx`
- `apps/web/src/app/platform/settings/page.tsx`
- `apps/web/src/app/platform/subscriptions/page.tsx`
- `apps/web/src/app/pricing/page.tsx`
- `apps/web/src/app/profile/page.tsx`
- `apps/web/src/app/register/page.tsx`
- `apps/web/src/app/reset-password/page.tsx`
- `apps/web/src/app/settings/page.tsx`
- `apps/web/src/app/settings/roles/page.tsx`
- `apps/web/src/app/subscription/page.tsx`
- `apps/web/src/components/attendance/AttendanceProofCapture.tsx`
- `apps/web/src/components/dashboard/DashboardAnalytics.tsx`
- `apps/web/src/components/dashboard/DashboardSubscriptionBar.tsx`
- `apps/web/src/components/layout/AppShell.tsx`
- `apps/web/src/components/layout/Sidebar.tsx`
- `apps/web/src/components/layout/Topbar.tsx`
- `apps/web/src/components/navigation/HrNav.tsx`
- `apps/web/src/components/navigation/OrganizationNav.tsx`
- `apps/web/src/components/navigation/PlatformNav.tsx`
- `apps/web/src/components/reports/ReportsDashboard.tsx`
- `apps/web/src/components/sidebar/Sidebar.tsx`
- `apps/web/src/layouts/EmployeeLayout.tsx`
- `apps/web/src/layouts/HrManagerLayout.tsx`
- `apps/web/src/layouts/OrganizationAdminLayout.tsx`
- `apps/web/src/layouts/PlatformAdminLayout.tsx`
- `apps/web/src/lib/auth.ts`
- `apps/web/src/lib/platform.ts`
- `apps/web/tsconfig.json`
- `audit-report/PRODUCTION_AUDIT_PROGRESS.md`
- `audit-report/PRODUCTION_READINESS_REPORT.md`
- `package.json`
- `pnpm-lock.yaml`

## Appendix B — Exact untracked paths

- `.github/workflows/ci.yml`
- `apps/api/prisma/migrations/20261118170000_grant_org_admin_vendor_permissions/migration.sql`
- `apps/api/prisma/migrations/20261120100000_platform_plan_management_permission/migration.sql`
- `apps/api/src/config/env.validation.spec.ts`
- `apps/api/src/dev/seed-subscription-demos.ts`
- `apps/api/src/platform/dto/platform-organizations-query.dto.spec.ts`
- `apps/api/src/platform/dto/platform-organizations-query.dto.ts`
- `apps/api/src/platform/dto/platform-subscriptions-query.dto.spec.ts`
- `apps/api/src/platform/dto/platform-subscriptions-query.dto.ts`
- `apps/api/src/platform/plan-configuration.spec.ts`
- `apps/api/src/platform/platform.guard.spec.ts`
- `apps/api/src/platform/scheduled-plan-change.ts`
- `apps/api/src/platform/subscription-billing.spec.ts`
- `apps/api/src/platform/subscription-billing.ts`
- `apps/api/src/platform/subscriptions.authorization.spec.ts`
- `apps/api/src/platform/subscriptions.service.spec.ts`
- `apps/api/src/provisioning/provisioning.staging.spec.ts`
- `apps/api/src/services/plan-entitlement.service.spec.ts`
- `apps/api/src/staging/bootstrap-platform-admin.spec.ts`
- `apps/api/src/staging/bootstrap-platform-admin.ts`
- `apps/api/src/staging/provision-demo-organizations.spec.ts`
- `apps/api/src/staging/provision-demo-organizations.ts`
- `apps/api/src/staging/staging-safety.spec.ts`
- `apps/api/src/staging/staging-safety.ts`
- `apps/api/src/staging/staging-test-config.ts`
- `audit-report/API_CONNECTIVITY_FIX.md`
- `audit-report/API_ENDPOINT_INVENTORY.md`
- `audit-report/DATABASE_AUDIT.md`
- `audit-report/DEPLOYMENT_READINESS.md`
- `audit-report/DEPLOYMENT_SPRINT_PHASE_1.md`
- `audit-report/DEVELOPMENT_DEPENDENCY_SECURITY.md`
- `audit-report/FEATURE_VERIFICATION_MATRIX.md`
- `audit-report/FINAL_PRE_RELEASE_AUDIT.md`
- `audit-report/FINAL_PRODUCTION_GO_NO_GO.md`
- `audit-report/FINAL_RELEASE_CANDIDATE_REPORT.md`
- `audit-report/HRM_CODEBASE_OPTIMIZATION_AUDIT.md`
- `audit-report/LEAVE_TYPES_FIX_EXECUTION_REPORT.md`
- `audit-report/LOG_ERROR_REPORT.md`
- `audit-report/NEXT_RELEASE_TASK_PLAN.md`
- `audit-report/PERFORMANCE_REPORT.md`
- `audit-report/PHASE_1_SECURITY_REMEDIATION_EXECUTION_REPORT.md`
- `audit-report/PHASE_1_SECURITY_REMEDIATION_REPORT.md`
- `audit-report/PHASE_2_BUILD_VERIFICATION_REPORT.md`
- `audit-report/PLATFORM_ORGANIZATIONS_PAGINATION.md`
- `audit-report/PLATFORM_ORGANIZATIONS_PAGINATION_REVIEW.md`
- `audit-report/PLATFORM_SUBSCRIPTIONS_FINAL_FIXES.md`
- `audit-report/PLATFORM_SUBSCRIPTIONS_PAGINATION.md`
- `audit-report/PLATFORM_SUBSCRIPTIONS_PAGINATION_REVIEW.md`
- `audit-report/PNPM_AUDIT_DEVELOPMENT_FULL.json`
- `audit-report/PNPM_AUDIT_DEVELOPMENT_FULL.txt`
- `audit-report/PRISMA_WINDOWS_DLL_EPERM_FIX.md`
- `audit-report/PRODUCTION_DEPLOYMENT_CHECKLIST.md`
- `audit-report/PRODUCTION_READINESS_AUDIT.md`
- `audit-report/RELEASE_CANDIDATE_REVIEW.md`
- `audit-report/REMAINING_WORK.md`
- `audit-report/SECURITY_AUDIT.md`
- `audit-report/SECURITY_DEPENDENCY_REMEDIATION.md`
- `audit-report/SPRINT_BASELINE.md`
- `audit-report/SPRINT_PART_1.md`
- `audit-report/SPRINT_PART_2_TENANT_SECURITY.md`
- `audit-report/SPRINT_PART_3_AUTH_SECURITY.md`
- `audit-report/SPRINT_PART_4_DATABASE_RECOVERY.md`
- `audit-report/SPRINT_PART_5_E2E_INTEGRATIONS.md`
- `audit-report/SPRINT_PART_8_LINUX_BUILD.md`
- `audit-report/SPRINT_PART_8_LINUX_BUILD_OUTPUTS/final-clean-snapshot/environment.txt`
- `audit-report/SPRINT_PART_8_LINUX_BUILD_OUTPUTS/final-clean-snapshot/summary.tsv`
- `audit-report/SPRINT_PART_8_LINUX_BUILD_OUTPUTS/initial-cache-diagnostic/summary.tsv`
- `audit-report/SPRINT_PART_8_LINUX_BUILD_OUTPUTS/openssl3-debian12/summary.tsv`
- `audit-report/SPRINT_PART_9_CI.md`
- `audit-report/SPRINT_PART_9_CI_OUTPUTS/debian12-openssl3/summary.tsv`
- `audit-report/STAGING_DEPLOYMENT_GUIDE.md`
- `audit-report/WORKSTREAM_A_BUILD_CI.md`
- `audit-report/WORKSTREAM_B_SECURITY.md`
- `audit-report/WORKSTREAM_C_TENANT_SECURITY.md`
- `audit-report/WORKSTREAM_D_DATABASE_STORAGE.md`
- `audit-report/WORKSTREAM_E_FUNCTIONAL_TESTING.md`
- `audit-report/WORKSTREAM_F_INTEGRATIONS.md`
- `audit-report/WORKSTREAM_G_PERFORMANCE_RELIABILITY.md`
- `audit-report/WORKSTREAM_H_DEPLOYMENT.md`


- `audit-report/PHASE_3_WORKTREE_REVIEW_REPORT.md` — this deliverable, created after the 70-entry untracked snapshot above; classified as documentation/report.
