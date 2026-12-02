# HRM Production Deployment Completion Report

Assessment date: 2026-11-21 (local project audit; no production access)
Branch: `staging`

## 1. Status

**NO-GO for production release.** The application builds successfully for the API and shared package in isolated checks, and TypeScript checks pass. The web production build did not complete: Next.js exited with Windows `spawn EPERM`. No permission/security control was bypassed. Production schema state is not independently verified, and the supplied readiness response reports `subscriptionPriceSchemaReady: false`. Production migration history has a reported P3009 failed migration. The migration history also lacks creation DDL for schema-defined attendance objects. A tracked credential-bearing development file remains a release/history security gate until credential-owner actions and approved history remediation are complete.

No production database was contacted, no migration or seed script ran, and no provider was contacted or deployed.

## 2. Repository and configuration audit

- Monorepo: pnpm workspace (`apps/*`, `packages/*`); package manager pinned to pnpm 10.5.2.
- Root engine asks for Node `>=24.22.1 <25`; this machine reports Node 24.22.0, so it is one patch below the declared minimum. Use the declared Node version for release verification.
- API scripts: `pnpm --filter @hrm/api build` (includes Prisma generate-if-needed then Nest build), `pnpm --filter @hrm/api start:prod` (runs `node dist/main`). Shared: `pnpm --filter @hrm/shared build`. Web: `pnpm --filter @hrm/web build` (`next build`).
- Prisma uses PostgreSQL and `DATABASE_URL`. Schema validation passed. Generated client was current and generation check skipped regeneration.
- Health endpoints: `GET /health` and `GET /health/readiness`; readiness returns HTTP 503 when required DB/schema capabilities are missing.
- Production CORS requires exact HTTPS frontend origins in `CORS_ORIGIN`; credentials are enabled. `AUTH_COOKIE_SAME_SITE` must be explicit. Frontend API calls use `NEXT_PUBLIC_API_BASE_URL`.
- No root `vercel.json` or `render.yaml` is present. `.vercelignore` and Next config exist. No service settings have been applied.
- Document and attendance files are locally stored encrypted with AES-256-GCM and restrictive file permissions. Production requires absolute durable mount paths and separate 64-hex-character encryption keys. Documents default to a 5 MB limit (configurable 1–50 MB); attendance images are capped at 5 MB. Render ephemeral disk is unsuitable. Configure a private persistent disk and back up both files and matching encryption keys. Verify download authorization and tenant checks in an isolated environment before production.

## 3. Migration findings and safe repair gate

- Migration inventory contains the initial HR foundation, SaaS foundation, commerce and subscription changes, and later access-control migrations. Two permission migrations are currently untracked and must be deliberately reviewed/included if they are intended for this release.
- Static comparison found **no migration SQL** creating `AttendanceRecord`, `Shift`, or `EmployeeShiftAssignment`, nor PostgreSQL enum types `AttendanceStatus` and `AttendanceSource`; all five are declared in `schema.prisma`. The image/location migration `20261115140000_attendance_photo_location` attempts to `ALTER TABLE "AttendanceRecord"`, so it cannot succeed on a database where that table is absent.
- `TenantSubscription` is created in `02_add_saas_platform_foundation`; `PlanPrice` is created in `20261115103000_paid_onboarding_commerce`; `20261117120000_link_subscription_price` adds `TenantSubscription.priceId`, its index, and FK to `PlanPrice`. File ordering is valid, but production reports that `priceId` is missing. This is not proof of the live migration table or schema state.
- Production reports P3009 for `20261115140000_attendance_photo_location`. Its execution may have failed before any change or partially applied; neither state may be assumed. Do not mark it rolled back/applied and do not run `migrate deploy` until its recorded state and the actual PostgreSQL catalog have been compared.
- No corrective migration is authored: the complete target schema and production catalog are not available, and the failed migration state is unresolved. An additive reconciliation migration must be designed only after read-only inspection of production table/column/type/index/constraint state and `_prisma_migrations`, plus a verified backup and explicit production-change approval. Never use `db push` or reset.
- To proceed, the repository owner/DB administrator should run approved **read-only catalog queries** against the intended production database and provide sanitized results containing only object names, definitions, migration names, and status fields. Do not share database URLs, row data, or raw logs. Confirm which database/service is selected before any later write.

## 4. Verification performed

- Prisma schema validation: **PASS** (`pnpm --filter @hrm/api prisma:validate`).
- Prisma client generation check: **PASS/current**; script skipped regeneration because generated client was current.
- Shared package isolated production build: **PASS**; emitted JS and declaration files to temporary output outside repository, then removed that temporary output.
- API isolated Nest production build: **PASS**; emitted `main.js` to temporary output outside repository, then removed that temporary output.
- API typecheck: **PASS** (`pnpm --filter @hrm/api typecheck`, exit 0).
- Web typecheck: **PASS** (`pnpm --filter @hrm/web typecheck`, exit 0).
- API environment validation and staging safety tests: **PASS**, 2 suites / 34 tests.
- Web production build: **FAIL / NOT VERIFIED**. Isolated-output attempt with a placeholder public API URL ended in Next.js Windows `spawn EPERM` (`-4048`). No security control was disabled. Repeat on a supported clean Linux CI runner before release.
- Linux build: **NOT RUN**. No claim of Linux success.
- Production readiness URL: **NOT independently verified** in this assessment; the response in the task description is user-provided evidence.
- Database migrations, production DB inspection, smoke tests and provider deployment: **NOT RUN**.

## 5. Environment variable name checklist

Configure names in the provider secret/environment settings; never put secret values in source control.

### Vercel (web)

- Required: `NEXT_PUBLIC_API_BASE_URL` (public HTTPS base URL of the API, no secret).
- Referenced by server route: same name is used for the email-verification forwarding endpoint.
- `NEXT_PUBLIC_URL` is read by source and should be set to the canonical public frontend origin if that code path is used.

### Render (API)

Required by validation / production operation:
- `NODE_ENV` = production; `DEPLOYMENT_ENV` = production; `DATABASE_URL`; `JWT_SECRET`; `CORS_ORIGIN`; `AUTH_COOKIE_SAME_SITE`.
- `EMAIL_PROVIDER_URL`, `EMAIL_PROVIDER_API_KEY` (both required for production email delivery).
- `PAYMENT_PROVIDER_MODE` must explicitly be `payu` or `disabled`; production sandbox mode is rejected. If PayU is selected: `PAYU_ENV`, `PAYU_MERCHANT_KEY`, `PAYU_MERCHANT_SALT`, `PAYU_SUCCESS_URL`, `PAYU_FAILURE_URL`, `PUBLIC_APP_URL`; configure `PAYU_PAYMENT_URL`, `PAYU_VERIFY_PAYMENT_URL`, `PAYU_WEBHOOK_URL`, and `PAYMENT_WEBHOOK_SECRET` when required by chosen provider flow. For live payments `PAYU_ENV=production`; do not enable until payment owner approves.
- `DOCUMENT_STORAGE_DIR`, `DOCUMENT_STORAGE_ENCRYPTION_KEY`, `ATTENDANCE_STORAGE_DIR`, `ATTENDANCE_STORAGE_ENCRYPTION_KEY` (absolute paths on private persistent storage; each encryption key is a newly generated independent 32-byte key represented as 64 hex characters).

Optional/defaulted or feature-specific API names identified in validation/source:
- `API_PORT`, `PORT`, `API_HOST`, `OUTBOX_POLL_INTERVAL_MS`, `PAYMENT_GRACE_PERIOD_DAYS`, `DOCUMENT_MAX_FILE_SIZE_MB`, `LOG_LEVEL`.
- `PAYMENT_PROVIDER_MODE`, `PAYU_ENV`, `PAYMENT_WEBHOOK_SECRET`, `ORDER_ACCESS_SECRET`, `PUBLIC_APP_URL`, and provider URL/key names listed above depend on selected commerce/payment configuration.
- `SUPPORT_EMAIL` is referenced by code; confirm its feature-specific requirement before launch.
- `PROVISIONING_SERVICE_TOKEN` is used by provisioning code; configure only if that integration is enabled.
- Do not set demo seed/bootstrap variables or run demo bootstrap scripts in production without a separate reviewed synthetic-data plan. Source also references `DEMO_MODE_ENABLED`, `DEMO_MODE_ALLOW_PRODUCTION`, `ALLOW_PEOPLE_PILOT_DEMO_SEED`, `STAGING_ADMIN_BOOTSTRAP_SECRET`, and staging/demo credentials; these are not generic production settings.

Names are source-derived; confirm the complete runtime set through a reviewed environment-validation run and route-by-route feature audit before creating provider settings. No values were read into this report.

## 6. Hosting settings to prepare (not applied)

### Render API

- Root: repository root (`.`) for the pnpm workspace.
- Build: `pnpm install --frozen-lockfile && pnpm --filter @hrm/shared build && pnpm --filter @hrm/api build`.
- Start: `pnpm --filter @hrm/api start:prod`.
- Health check path: `/health/readiness` (it reports migration-sensitive schema readiness).
- Set the repository-declared Node version via Render environment `NODE_VERSION=24.22.1` or a supported version file after confirming Render accepts that exact patch; current local Node is below the declared minimum.
- Persistent private disk: mount at a durable absolute path, then set `DOCUMENT_STORAGE_DIR` and `ATTENDANCE_STORAGE_DIR` to subdirectories on that mount. Provision no disk until owner approves cost. Backup file contents and encryption keys together.
- Keep migrations out of the build/start command until migration state is repaired and approved.

### Vercel web

- Framework: Next.js. Monorepo root should include workspace dependencies; use `apps/web` as app root only if Vercel is configured to include/install from the workspace root. Otherwise use repository root and set the app build command to `pnpm --filter @hrm/web build`, with Next output from `apps/web/.next` according to Vercel monorepo settings.
- Install from workspace root with `pnpm install --frozen-lockfile`; build shared first if required, then web. Configure only `NEXT_PUBLIC_API_BASE_URL` (and `NEXT_PUBLIC_URL` if used) as public values. Do not add backend secrets to Vercel.
- No output export setting is appropriate for a standard Next server app; use Vercel's Next.js integration, not static export.
- Confirm exact project-root and build-output behavior in a non-production preview deployment before promoting.

## 7. Release and security gates

- Preserve all current worktree content. At latest inspection, Git status showed 1 deletion, 101 modified paths, and 89 untracked paths (191 status entries; these counts can change). Do not bulk-stage this tree.
- `.dev-account-2` remains a known tracked-history secret concern from prior audit, though removed from the current index and ignored locally. Credential issuer/revocation and owner-approved coordinated history cleanup remain release blockers. Do not push until those actions are documented. Never include the file or checkpoint/reports containing secrets in a release artifact.
- Two tracked `.bak` files exist in API source areas and are locally ignored by pattern but remain tracked. They can enter a Git-based artifact unless explicitly excluded. Attempted index-only exclusion was rejected by automatic review due the explicit no-staging-state restrictions; no workaround was used. Owner must decide a safe tracked-file removal in a separately authorized change.
- Do not include audit reports, logs, local env files, backups, local database files, upload data, build outputs, or private agent/development files. Review the exact release diff and artifact before publishing.
- No stage/commit/push/deploy was performed.

## 8. Required next actions, in order

1. Have the credential owner verify issuer, rotate/revoke the credential, invalidate sessions/tokens, review account activity, and record sanitized evidence. Obtain repository-owner approval and coordinate the already-prepared `.dev-account-2` history cleanup before any push.
2. Have the DB administrator verify a fresh, recoverable backup and run read-only SQL against the exact production database to capture `_prisma_migrations` status and PostgreSQL catalog definitions for attendance, subscription, commerce, indexes and foreign keys. Do not send secret values or row data.
3. Compare those results against all committed migrations and the Prisma schema. Design an additive corrective migration for the proven delta; make no changes to existing migration files. Review it with the DB owner.
4. Obtain explicit approval for production schema change. Apply the specific reviewed recovery action for P3009 only after checking the failed migration's complete effects; then apply corrective migrations in a controlled maintenance window. Do not run `migrate deploy` until reviewed sequence is approved.
5. Run CI on Linux using Node 24.22.1 and pnpm 10.5.2; resolve or explain web build failure there. Run a fresh isolated PostgreSQL integration verification with synthetic data.
6. Only after security, migration, backup, build, and owner approvals: configure provider environment, persistent disk, deploy API, verify readiness, deploy web preview, smoke-test, then promote public URL.

Rollback: pause deployment/promotion; route traffic back to the prior known-good app release. For schema changes, use a reviewed forward repair or restore the pre-change backup only under DBA approval; never assume code rollback reverses DDL. Restore encrypted files and their matching keys together. Do not restore production customer data into a demo environment.
