# People Pilot — 60-Minute Staging Deployment Guide

**Preparation only, 2026-11-21.** No provider resource was created, no database was contacted, and no deployment, migration, seed, bootstrap, CI run, or Git mutation was performed. This guide documents a path to a first isolated staging deployment; the repository is **not release-ready**.

## 1. Readiness decision

**Blocked pending credential-owner action and an approved clean release revision.** `.dev-account-2` is tracked in the current branch and was previously identified as containing credential-bearing fields. Its contents were not accessed or reproduced. `.vercelignore` excludes it from Vercel source upload as defense in depth, but cannot remove it from Git clones or Render checkouts. The credential owner must verify the affected credentials without using the stored values, rotate/revoke any active or reused credential, and approve history remediation. Do not release or deploy before that work is complete and reviewed. `api-live.log` is ignored by Git (`*.log`) and excluded from Vercel; its presence/content provenance remains an owner security follow-up. Do not copy it into an artifact.

Before this preparation there were 190 worktree entries (100 modified tracked, 90 untracked; none staged). This task adds the guide and `.vercelignore`; the build scratch output has been removed. The repo is on branch `staging`, HEAD `3e34316b6dd991e02eee89b8e03b6366457e7041`; one remote exists. Preserve this work and review a minimal allowlist before any future release. No files were staged or committed. The current installed Node is 24.22.0, while the project/CI target is 24.22.1; local builds are not evidence for the requested exact runtime.

Windows API/shared builds can be isolated; Next production build has previously failed on Windows with `spawn EPERM`. No Linux deployment build has been executed. The included Ubuntu CI definition is the route to Linux evidence after its reviewed workflow/source changes are in an approved revision. No build success is claimed here unless recorded in the verification section below.

## 2. Minimal release manifest

This is a minimal source allowlist, not an instruction to release the entire worktree. Select the required application changes from these paths only after reviewing each diff and untracked file:

| Path | Current status | Release purpose |
|---|---|---|
| `package.json`, `pnpm-lock.yaml` | Modified tracked | Runtime/package manager and locked workspace dependencies |
| `pnpm-workspace.yaml` | Existing tracked | Workspace layout |
| `.node-version` | New untracked | Exact Node pin, if retained after review |
| `apps/api/package.json`, `apps/api/nest-cli.json`, `apps/api/tsconfig*.json` | Modified tracked / existing tracked as applicable | API build/runtime scripts and configuration |
| `apps/api/src/**` | Modified tracked and new untracked files exist | API source; include only reviewed runtime-required files |
| `apps/api/scripts/prisma.cjs` | Modified tracked | Prisma command wrapper |
| `apps/api/scripts/prisma-platform.cjs` | New untracked | Prisma platform guard, if retained after review |
| `apps/api/prisma/schema.prisma` | Existing tracked | Active Prisma schema |
| `apps/api/prisma/migrations/**` | Existing tracked plus new untracked migration files | Include all reviewed, ordered migration source required by the schema |
| `apps/web/package.json`, `apps/web/next.config.ts`, `apps/web/tsconfig.json`, `apps/web/src/**` | Modified tracked and new untracked files exist | Frontend build/runtime; include only reviewed required source |
| `packages/shared/package.json`, `packages/shared/src/**`, package TS config | Existing/modified tracked as applicable | Shared workspace package |
| `.github/workflows/ci.yml` | New untracked; edited in this preparation | Linux CI and manual dispatch; review before release |
| `.vercelignore` | New untracked; created in this preparation | Exclude local credentials/logs/private files from Vercel upload |

**Excluded:** `.dev-account-2` (sensitive, tracked in HEAD); `.dev-account`, `.env*` local files, `DEMO_SUBSCRIPTION_CREDENTIALS.local.md`, `.staging-demo-credentials.json`, `api-live.log` and all `*.log`, `audit-report/**`, `apps/api/private/**`, `node_modules/**`, `dist/**`, `.next*/**`, local backups, generated artifacts, and unrelated worktree entries. Keep `.dev-account-2` out of any release commit and deployment artifact; `.vercelignore` does not solve its tracked-Git exposure. Do not deploy a Git revision containing it until owner-approved remediation is complete.

Manifest statuses above describe the current repository inventory where known; verify every selected path with Git status and review its full diff immediately before a separate release process. Do not stage/commit/push as part of this preparation.

## 3. Vercel frontend

- Framework: Next.js. Root directory: `apps/web`.
- Enable **Include source files outside the Root Directory** for the monorepo shared package.
- Install: `pnpm install --frozen-lockfile`
- Build: `pnpm --filter @hrm/shared build && pnpm --filter @hrm/web build`
- Output: Next.js default `.next`; set `HRM_NEXT_DIST_DIR=.next`.
- Node: select `24.x` where offered; Vercel does not pin the patch version like CI.
- Preview/staging public variables: `NEXT_PUBLIC_API_BASE_URL` = HTTPS Render API origin; `NEXT_PUBLIC_URL` = HTTPS frontend origin; `HRM_NEXT_DIST_DIR` = `.next`. `NEXT_PUBLIC_*` values are public. No backend secrets belong in Vercel.
- Ensure the root `.vercelignore` is included in the reviewed revision. `.dev-account-2` remains a separate release blocker.

## 4. Render API

- Runtime: Node. Root directory: repository root (blank).
- Set `NODE_VERSION=24.22.1`; package manager is pinned to pnpm `10.5.2` by root `package.json`.
- Build: `pnpm install --frozen-lockfile && pnpm --filter @hrm/shared build && pnpm --filter @hrm/api build`
- Start: `pnpm --filter @hrm/api start:prod`
- Health check: `/health/readiness`; liveness: `/health`.
- Instances: one (local persistent-file and process-local behavior is not horizontally scalable).
- Private persistent disk mount: `/var/data`. Set `DOCUMENT_STORAGE_DIR=/var/data/people-pilot/documents` and `ATTENDANCE_STORAGE_DIR=/var/data/people-pilot/attendance`.
- `API_HOST=0.0.0.0`; Render supplies `PORT`. Disable auto-deploy until release gates pass.

Readiness may return 503 until database/schema and required capability checks pass. Do not put migrations in build or start commands.

## 5. PostgreSQL and private file storage

Create a **new managed PostgreSQL database named `peoplepilot_staging`**, with a unique staging-only role/password and no production/dev data. Do not use `hrm_dev` or development credentials. Record provider resource ID, host, region, database name, and TLS configuration. Before any migration or application connection, independently verify the resource identity, `current_database()`, staging role, encrypted connection, certificate/hostname verification, and that no application tables/data exist. Empty appearance alone does not prove isolation. This preparation did not perform those checks.

Use a verified provider CA certificate and strict TLS verification. Prisma URL parameters for this repository: `sslmode=require`, `sslaccept=strict`, and `sslcert` pointing to the provider CA file (Render Secret File path `/etc/secrets/peoplepilot-staging-root-ca.pem`). Keep the URL in Render's secret store; never print it. Use the provider's externally reachable endpoint if its internal endpoint cannot satisfy CA verification. Limit inbound DB access to approved Render egress; do not use `0.0.0.0/0`. Keep connection pool size bounded for one API instance and within the DB plan's connection budget.

Store uploads on a private persistent disk; never expose its mount as a static/public directory. Documents default to 5 MB; `DOCUMENT_MAX_FILE_SIZE_MB` is configurable from 1 to 50 MB. Attendance images are limited to 5 MiB; CSV uploads to 5 MB. Preserve MIME/content checks and authorization on every read/download. Configure separate staging-only 64-hex encryption keys for documents and attendance. Restrict filesystem permissions. Back up the database, encrypted files, and matching key versions together; verify a restore procedure before storing real staging documents. No upload or backup was performed here.

## 6. Environment variable name checklist

Set only in the named provider's protected environment/secret manager. Values are intentionally omitted. Names below are derived from current validators and code; some are conditional or defaulted. Never copy development or production secret values.

**Vercel (public/build):** `NEXT_PUBLIC_API_BASE_URL` (required HTTPS API origin), `NEXT_PUBLIC_URL` (frontend URL used by verification flow), `HRM_NEXT_DIST_DIR` (set `.next`).

**Render (API):** `NODE_ENV` (production), `DEPLOYMENT_ENV` (staging), `NODE_VERSION` (24.22.1), `PORT` (Render-supplied), `API_HOST`, `API_PORT`, `CORS_ORIGIN` (exact HTTPS frontend origin, no path/wildcard), `AUTH_COOKIE_SAME_SITE` (choose after domain topology review), `DATABASE_URL`, `JWT_SECRET`, `LOG_LEVEL`, `PUBLIC_APP_URL`, `OUTBOX_POLL_INTERVAL_MS`, `PAYMENT_GRACE_PERIOD_DAYS`, `PAYMENT_PROVIDER_MODE` (disabled for initial staging), `PAYU_ENV` (test only if sandbox is later approved), `PAYU_MERCHANT_KEY`, `PAYU_MERCHANT_SALT`, `PAYU_PAYMENT_URL`, `PAYU_VERIFY_PAYMENT_URL`, `PAYU_SUCCESS_URL`, `PAYU_FAILURE_URL`, `PAYU_WEBHOOK_URL`, `PAYMENT_WEBHOOK_SECRET`, `ORDER_ACCESS_SECRET`, `EMAIL_PROVIDER_URL`, `EMAIL_PROVIDER_API_KEY`, `DOCUMENT_STORAGE_DIR`, `DOCUMENT_STORAGE_ENCRYPTION_KEY`, `ATTENDANCE_STORAGE_DIR`, `ATTENDANCE_STORAGE_ENCRYPTION_KEY`, `DOCUMENT_MAX_FILE_SIZE_MB`.

The production validator requires `DATABASE_URL`, `JWT_SECRET` (at least 32 characters), explicit `DEPLOYMENT_ENV=staging`, explicit `PAYMENT_PROVIDER_MODE=payu` or `disabled`, HTTPS `CORS_ORIGIN`, explicit cookie policy, paired email URL/key (both required for production runtime), both storage directories and both encryption keys. `PUBLIC_APP_URL` is optional unless PayU is selected. PayU credentials/URLs and webhook/order secrets are conditional; do not configure live payment credentials in staging.

**Operator-only / conditional API code names (do not enable on long-running service unless a separately reviewed operation needs them):** `ALLOW_PEOPLE_PILOT_DEMO_SEED`, `DEMO_MODE_ALLOW_PRODUCTION`, `DEMO_MODE_ENABLED`, `PROVISIONING_SERVICE_TOKEN`, `STAGING_ADMIN_BOOTSTRAP_SECRET`, `STAGING_ADMIN_BOOTSTRAP_SECRET_SHA256`, `STAGING_ADMIN_PASSWORD`, `SUPPORT_EMAIL`. They are not needed for a basic first staging boot. Do not run bootstrap/seed/provision scripts during this task.

Development-only scripts also reference `DEV_ORG_NAME`, `DEV_ORG_SLUG`, `DEV_USER_EMAIL`, `DEV_USER_PASSWORD`; the E2E harness references `HRM_E2E_BACKUP_PATH`, `HRM_E2E_BACKUP_SHA256`, `HRM_E2E_MANIFEST_PATH`, `HRM_E2E_RUN_ID`. They are not deployment settings and must not be configured for staging.

## 7. Migration procedure — gated, not executed

Only after owner approval, verified new resource identity, verified staging role, strict TLS verification, and read-only empty-database checks, use a protected operator environment that targets only the confirmed `peoplepilot_staging` database. Never run against `hrm_dev` or production. Commands, **not executed**:

```powershell
pnpm --filter @hrm/api prisma:validate
pnpm --filter @hrm/api prisma:migrate:deploy
pnpm --filter @hrm/api prisma:migrate:status
pnpm --filter @hrm/api prisma:validate
```

Execute `prisma:migrate:deploy` only after isolated database verification and explicit approval. Do not run `prisma:migrate`, seed, bootstrap, reset, `db push`, or any provisioning script as a substitute. Record sanitized results and verify expected tables/indexes and no pending migrations using the approved staging resource only.

## 8. Deployment order

1. Credential owner verifies/rotates/revokes affected credentials and approves history remediation; remove the tracked sensitive file from the eventual reviewed release history. Security review confirms artifact exclusions.
2. Review the full worktree and the minimal manifest; make a separate approved release revision. Confirm clean status and no secrets in the release tree/artifacts.
3. Run the reviewed Ubuntu CI workflow with Node 24.22.1/pnpm 10.5.2; do not dispatch until the workflow and revision are approved. Confirm Linux builds/tests pass.
4. Owner approves cost and creates isolated managed DB, Render service/disk, and Vercel staging project. Configure secrets and exact HTTPS domains/CORS.
5. Verify database resource ID, database/role, strict TLS identity, and emptiness before an approved migration.
6. Run the gated migration procedure and review schema status.
7. Deploy API first; verify `/health` and `/health/readiness`, private upload authorization/persistence, email sink, and payment-disabled behavior.
8. Deploy Vercel Preview/staging with public variables; smoke-test login/session, CORS, core HR flows, and API calls. Keep staging separated from production.

## 9. Health checks and smoke tests

After deployment, substitute the actual HTTPS origins:

- `https://<render-api-host>/health` — liveness.
- `https://<render-api-host>/health/readiness` — readiness; expect success only after DB/schema capability checks.
- Open the Vercel staging URL and verify browser network calls go only to the staging API; confirm credentialed CORS accepts the exact staging origin.
- Verify unauthenticated document/attendance URLs are denied; an authorized upload/download works, content/size limits reject invalid files, and files persist after an owner-approved restart.
- Verify email routes only to the approved sink/provider and payment mode remains disabled (unless separately approved sandbox setup exists).
- Do not use real employee/production data.

## 10. Rollback

Disable automatic deploys and route users away from the staging frontend/API. Roll back the Vercel Preview and Render service to the last approved staging build. Preserve the database and persistent disk for diagnosis; do not reset/drop them. Application rollback does not reverse migrations: use a forward corrective migration approved by the database owner. Restore files and database only from coordinated backups with matching encryption-key versions. Revoke staging credentials if exposed. Do not promote staging to production.

## 11. Manual actions required

1. Credential owner: verify and rotate/revoke credentials implicated by `.dev-account-2` without using its stored values; approve and perform reviewed history remediation. Review `api-live.log` provenance separately.
2. Release owner: review all 190 existing worktree entries, select the minimal allowlist above, inspect every selected diff, and keep the sensitive/local files excluded. Obtain a clean approved release revision; no Git action was done here.
3. Runtime owner: provide/install Node 24.22.1 for local verification if needed; current host was 24.22.0. Confirm pnpm 10.5.2.
4. Infrastructure owner: approve current provider costs, regions, domains, retention/backups, and create the isolated resources. No provider accounts/resources were accessed here.
5. Database owner: verify the new `peoplepilot_staging` identity, unique credentials, TLS certificate/hostname validation, and empty state; provide the CA file through Render Secret Files.
6. App owner: configure the provider variables above with staging-only values, select cookie policy for the chosen domains, and verify email sink/payment-disabled settings.
7. After approval, run Linux CI, approve and execute migrations against the verified empty staging database, then deploy API followed by frontend and run smoke tests.

## Verification record

- **Passed:** API tests: 49 suites / 478 tests; API and web typechecks; shared typecheck and isolated shared TypeScript build; isolated API Nest build; Prisma schema validation; generated client current; API lint (0 errors, 287 warnings); web lint with the CI placeholder (0 errors, 42 warnings).
- **Failed/unavailable:** web production build stopped with Windows `spawn EPERM`; no Linux result is claimed. The Prisma platform probe also hit `spawn EPERM` launching the Windows schema engine; it did not prove a Linux target. Current Node is 24.22.0 (pnpm 10.5.2), not the required Node 24.22.1.
- **CI adjustment:** `workflow_dispatch` is added while retaining push and pull-request triggers. CI now supplies the public-only `NEXT_PUBLIC_API_BASE_URL=https://api.invalid` placeholder so Next build/lint can load config without staging secrets. Workflow was not run or dispatched.
- **Local environment caveat:** Next automatically reported loading `.env.local` during the web build attempt; its contents were not inspected or reproduced. The failed build output was isolated and removed. Ensure hosted builds use reviewed provider variables and do not upload local environment files.
- No database connection, migration, seed/bootstrap, provider setup, deployment, stage, commit, push, reset, stash, or cleanup of pre-existing work was performed.
