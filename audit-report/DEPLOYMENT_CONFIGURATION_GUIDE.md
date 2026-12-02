# People Pilot — Vercel and Render Configuration

**Preparation only. No provider has been connected or deployed.** This guide is internal and `audit-report/` is excluded by `.vercelignore`.

## Release gates

- Do not publish the current `staging` history yet. `.dev-account-2` is absent from the index and ignored, but remains in reachable historical commits. Its staged deletion does not rewrite history. Local history cleanup is still pending.
- `.env.example` and `.env.production.example` now contain placeholders in the working tree. Their edits are unstaged; do not rely on the current index until a narrowly reviewed release set is prepared.
- Keep all local `.env*`, logs, audit reports, private files, seeds, and backup files out of provider inputs. Do not deploy from this worktree while its branch history still contains the credential-bearing file.

## Vercel — Next.js

- Framework preset: **Next.js**.
- Root Directory: `apps/web`.
- Enable **Include source files outside of the Root Directory** so pnpm can access the workspace lockfile and `packages/shared`.
- Install Command: `pnpm install --frozen-lockfile`.
- Build Command: `pnpm --filter @hrm/shared build && pnpm --filter @hrm/web build`.
- Output Directory: leave at the Next.js framework default. `next.config.ts` selects `.next-production` for production builds; do not set static export or `public` output.
- Node.js: 24.22.1 as pinned in `.node-version` and the root package engine.
- Required frontend environment name: `NEXT_PUBLIC_API_BASE_URL`. Set it to the HTTPS **origin only** for the Render API, with no path, query, credentials, or fragment. This value is public and must contain no secret.
- Optional public frontend name used by the app: `NEXT_PUBLIC_URL`.
- `.vercelignore` excludes local environment files, log files, backups, private storage, and internal reports for CLI deployments. For Git-connected deploys, ensure sensitive files are also absent from the committed snapshot; do not rely on CLI ignore behavior alone. See [Vercel monorepo setup](https://vercel.com/docs/monorepos/monorepo-faq) and [`.vercelignore`](https://vercel.com/docs/deployments/vercel-ignore).

## Render — NestJS API

- Runtime: **Node**.
- Root Directory: repository root (`.`), so the workspace manifest, lockfile, and shared package are available.
- Build Command: `corepack enable && corepack prepare pnpm@10.5.2 --activate && pnpm install --frozen-lockfile && pnpm --filter @hrm/shared build && pnpm --filter @hrm/api build`.
- Start Command: `pnpm --filter @hrm/api start:prod`.
- Node.js: 24.22.1 (`.node-version`); pnpm 10.5.2.
- Health Check Path: `/health/readiness` (not `/api/v1/health/readiness`).
- Configure the API disk mount at `/var/data`; set document and attendance paths beneath it. Keep the service at one instance unless storage is moved to a shared private object store.
- Do not add a Render build filter as a substitute for excluding files: Render build filters only decide whether changes trigger an automatic build. Root-directory behavior and build filters are documented in [Render monorepo support](https://render.com/docs/monorepo-support).

### API environment names

Set required production values in Render's private Environment settings, never in source or browser-visible variables:

- Core: `NODE_ENV`, `DEPLOYMENT_ENV`, `DATABASE_URL`, `JWT_SECRET`, `CORS_ORIGIN`, `AUTH_COOKIE_SAME_SITE`, `EMAIL_PROVIDER_URL`, `EMAIL_PROVIDER_API_KEY`, `PAYMENT_PROVIDER_MODE`.
- Private storage: `DOCUMENT_STORAGE_DIR`, `DOCUMENT_STORAGE_ENCRYPTION_KEY`, `ATTENDANCE_STORAGE_DIR`, `ATTENDANCE_STORAGE_ENCRYPTION_KEY`.
- Use `PORT` supplied by Render. The service binds to `API_HOST` (default `0.0.0.0`); `API_PORT` is only a fallback.
- Optional tuning/contact names: `LOG_LEVEL`, `OUTBOX_POLL_INTERVAL_MS`, `PAYMENT_GRACE_PERIOD_DAYS`, `DOCUMENT_MAX_FILE_SIZE_MB`, `SUPPORT_EMAIL`, `PUBLIC_APP_URL`.
- Payment provider names when deliberately enabled: `PAYU_ENV`, `PAYU_MERCHANT_KEY`, `PAYU_MERCHANT_SALT`, `PAYU_PAYMENT_URL`, `PAYU_VERIFY_PAYMENT_URL`, `PAYU_SUCCESS_URL`, `PAYU_FAILURE_URL`, `PAYU_WEBHOOK_URL`, `PAYMENT_WEBHOOK_SECRET`, `ORDER_ACCESS_SECRET`.
- Staging bootstrap/demo names are one-shot administrative inputs, not normal long-lived API settings: `STAGING_ADMIN_BOOTSTRAP_SECRET`, `STAGING_ADMIN_BOOTSTRAP_SECRET_SHA256`, `STAGING_ADMIN_EMAIL`, `STAGING_ADMIN_PASSWORD`, `STAGING_DATABASE_CA_SHA256`, `STAGING_DATABASE_HOST`, `STAGING_DATABASE_PORT`, `STAGING_DEMO_PROVISIONING_ENABLED`, `STAGING_CREDENTIALS_PATH`, `DEMO_MODE_ENABLED`, `DEMO_MODE_ALLOW_PRODUCTION`, `ALLOW_PEOPLE_PILOT_DEMO_SEED`, `DEMO_SEED`, `DEMO_ORGANIZATION`, `DEMO_PLATFORM_ADMIN_EMAIL`, `DEMO_PLATFORM_ADMIN_PASSWORD`, `DEMO_ORG_ADMIN_EMAIL`, `DEMO_ORG_ADMIN_PASSWORD`, `DEMO_HR_MANAGER_EMAIL`, `DEMO_HR_MANAGER_PASSWORD`, `DEMO_EMPLOYEE_EMAIL`, `DEMO_EMPLOYEE_PASSWORD`, `DEMO_PROFESSIONAL_ADMIN_EMAIL`, `DEMO_PROFESSIONAL_ADMIN_PASSWORD`, `DEMO_PROFESSIONAL_HR_EMAIL`, `DEMO_PROFESSIONAL_HR_PASSWORD`, `DEMO_PROFESSIONAL_EMPLOYEE_EMAIL`, `DEMO_PROFESSIONAL_EMPLOYEE_PASSWORD`, `DEMO_ENTERPRISE_ADMIN_EMAIL`, `DEMO_ENTERPRISE_ADMIN_PASSWORD`, `DEMO_ENTERPRISE_HR_EMAIL`, `DEMO_ENTERPRISE_HR_PASSWORD`, `DEMO_ENTERPRISE_EMPLOYEE_EMAIL`, and `DEMO_ENTERPRISE_EMPLOYEE_PASSWORD`. Set only for an approved isolated setup, then remove them. Never copy local credential files to a provider.

`NODE_ENV=production` requires `DEPLOYMENT_ENV=staging` or `production`, an exact HTTPS `CORS_ORIGIN`, explicit `AUTH_COOKIE_SAME_SITE`, email provider configuration, both 64-hex storage encryption keys, and absolute persistent storage paths. Because Vercel and Render use different site origins, configure `AUTH_COOKIE_SAME_SITE=none` with HTTPS for the deployed frontend/API cookie flow. For a staging demo without payment processing, set `PAYMENT_PROVIDER_MODE=disabled`. Do not use live PayU credentials. The server rejects sandbox payment mode under production `NODE_ENV`.

## PostgreSQL and migrations

1. Create a new isolated database named `peoplepilot_staging`; do not reuse `hrm_dev` or production credentials/data.
2. Before migration, use the provider SQL console to verify `current_database()` is `peoplepilot_staging` and count public tables. It must be an empty staging database. Record the identity check without recording credentials.
3. Use the provider's TLS certificate and a connection URL with strict certificate verification. The staging safety helper expects `sslmode=require`, `sslaccept=strict`, and a trusted `sslcert` path; never set certificate acceptance to an insecure mode. Use the provider's internal database URL when supported. Do not invent a separate `DIRECT_URL`; the Prisma schema uses `DATABASE_URL`.
4. Migration order is timestamped: `20261118170000_grant_org_admin_vendor_permissions`, then `20261120100000_platform_plan_management_permission`. Both are idempotent permission grants. Keep both migration files in the release.
5. **Only after confirming the isolated database identity, emptiness, TLS, and receiving explicit approval**, run from the repository root:

   ```powershell
   pnpm --filter @hrm/api prisma:validate
   pnpm --filter @hrm/api prisma:migrate:deploy
   ```

   Neither command was run during preparation. API build runs Prisma client generation and Nest compilation; start runs `node dist/main`. Neither automatically runs migrations or seed scripts. Never invoke `prisma:migrate` (development) or any `demo:seed:*` / bootstrap command against production.

## Upload storage and demo data

- Mount a private persistent Render disk at `/var/data` and set `DOCUMENT_STORAGE_DIR=/var/data/documents` and `ATTENDANCE_STORAGE_DIR=/var/data/attendance`.
- Generate separate strong 64-character hexadecimal values for `DOCUMENT_STORAGE_ENCRYPTION_KEY` and `ATTENDANCE_STORAGE_ENCRYPTION_KEY` in Render's secret settings. Do not put them in templates or logs. Back up the disk privately and test restore procedures.
- Attendance image endpoints cap a single image at 5 MiB. Document route transport caps at 50 MiB; `DOCUMENT_MAX_FILE_SIZE_MB` controls the storage-level limit (default 5 MiB, allowed 1–50 MiB). Keep uploaded files private and served only through authenticated, organization-authorized API routes.
- Create demo records only with reviewed synthetic data on this isolated database. Do not use production or employee data. Bootstrap/seed scripts are manual and must not be run as part of build or start.

## Deployment and rollback order

1. Resolve credential rotation and complete the approved local history cleanup; separately obtain repository-owner approval before updating GitHub refs. Coordinate a push freeze with collaborators.
2. Prepare and verify an isolated, empty PostgreSQL database and private persistent disk.
3. Set Render variables and deploy the API; confirm `/health/readiness` returns HTTP 200.
4. After explicit database approval, apply the two migrations to the verified staging database and confirm readiness remains 200.
5. Set Vercel's `NEXT_PUBLIC_API_BASE_URL` to the API origin, set the exact Vercel site origin in Render `CORS_ORIGIN`, and deploy the frontend.
6. Smoke-test sign-in, session refresh, CORS, private document access, and attendance uploads with synthetic demo accounts/data.
7. Roll back frontend to the prior Vercel deployment and API to the prior Render deployment if needed. Database rollback is not automatic; restore a managed PostgreSQL backup or use a reviewed forward-fix. Do not delete staging data to roll back.

## Current readiness

Provider configuration is documented, but the project is **not ready to push or deploy**. History still contains `.dev-account-2`; `git-filter-repo` is unavailable; the two tracked `.bak` files could not be untracked because the Git index write was blocked; and full production builds have not been verified under Node 24.22.1. Resolve these before release.
