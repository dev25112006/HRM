# Public Demo Deployment Readiness

**Assessment date:** 2026-11-21

**Scope:** read-only inspection of application source, package scripts, deployment-related configuration, Prisma schema/migrations, environment-variable names, and current Git metadata. No local environment/account file was opened. No environment values were read or printed. No build, migration, database connection, provider contact, or deployment was performed.

## Overall decision

**BLOCKED for release or deployment.** The tracked `.dev-account-2` security finding has an unknown origin, credential revocation is unconfirmed, and repository-owner approval for history remediation is pending. Keep that as a mandatory release gate. This assessment did not change application files; only this report was created.

The current branch is `staging`. The worktree has **100 modified tracked paths and 94 untracked paths**, with nothing staged. It is not a clean release snapshot. Two active Prisma migration files and the staging demo/bootstrap source files are untracked and require review before release. `.vercelignore` exists but is also untracked; it cannot remove `.dev-account-2` from Git history or from a Render repository checkout.

### Classification key

- **READY:** the relevant implementation/configuration exists in source.
- **NEEDS CONFIGURATION:** provider settings, values, or resources still need owner setup.
- **NEEDS CODE CHANGE:** source changes are needed before this capability can safely work.
- **BLOCKED:** a release/security gate prevents proceeding.
- **NOT VERIFIED:** this inspection did not prove live behavior or a successful build/deployment.

## 1. Vercel frontend — **NEEDS CONFIGURATION**

The Next.js app is `apps/web`. No `vercel.json` exists; configure the project in Vercel after the security and release gates are cleared.

| Setting | Required configuration |
|---|---|
| Root Directory | `apps/web` |
| Monorepo source | Enable inclusion of source files outside the root so the root pnpm workspace and `packages/shared` can be used |
| Install Command | `pnpm install --frozen-lockfile` |
| Build Command | `pnpm --filter @hrm/shared build && pnpm --filter @hrm/web build` |
| Output | Next.js output directory `.next`; set `HRM_NEXT_DIST_DIR` to `.next` because the app otherwise selects `.next-production` for production builds |
| Node | Select Node 24.x where Vercel offers the runtime setting; Vercel may not pin the exact `24.22.1` patch |
| Public environment names | `NEXT_PUBLIC_API_BASE_URL`, `NEXT_PUBLIC_URL`, `HRM_NEXT_DIST_DIR` |

`NEXT_PUBLIC_API_BASE_URL` must be an HTTPS API **origin** with no credentials, path, query, or fragment. `NEXT_PUBLIC_URL` should be the stable HTTPS frontend origin used by verification links. Values beginning `NEXT_PUBLIC_` are included in browser-side code; never put backend credentials there.

The root `.vercelignore` currently excludes several local credentials, environment files, logs, audit reports, private API data, and some outputs, but it is untracked and not a complete exclusion for every tracked backup/build path. Review it before release. It does not solve tracked Git-history exposure, and it does not govern Render checkouts.

## 2. Render backend — **NEEDS CONFIGURATION**

The NestJS API is `apps/api`. No `render.yaml`, `Dockerfile`, or `Procfile` exists. Configure a native Node web service from the repository root; do not set the root directory to `apps/api`, because the shared package and workspace lockfile are at the repository root.

| Setting | Required configuration |
|---|---|
| Root Directory | Repository root (leave blank in Render) |
| Runtime | Node; configure `NODE_VERSION` as `24.22.1` |
| Package manager | `pnpm@10.5.2` is pinned by root `package.json`; use Corepack/pnpm in the build environment |
| Build Command | `pnpm install --frozen-lockfile && pnpm --filter @hrm/shared build && pnpm --filter @hrm/api build` |
| Start Command | `pnpm --filter @hrm/api start:prod` |
| Health Check Path | `/health/readiness` |
| Instances | One instance for the current local-disk and process-local design |
| Bind settings | Set `API_HOST` to `0.0.0.0`; Render supplies `PORT` |
| Persistent disk | Attach private persistent disk at `/var/data` (details in section 7) |

The API package build runs Prisma client generation if needed and then `nest build`. The production start script runs `node dist/main`. Do not put migrations, demo seeds, or admin bootstrap in the service build or start command.

## 3. PostgreSQL staging database — **NEEDS CONFIGURATION**

The schema uses PostgreSQL through Prisma. No database was contacted and no staging resource exists from this assessment. Create a **new, isolated** managed database named `peoplepilot_staging`, with a unique staging-only role and no production or development data. Never use `hrm_dev` or copied development credentials.

The staging safety code pins the expected database name and checks the configured database host, port, TLS parameters, and a CA fingerprint before its staging operations. The `DATABASE_URL` must use provider-verified TLS with `sslmode`, `sslaccept`, and `sslcert` parameters; the staging checks require strict certificate verification and a verified CA file. The earlier runbook specifies the Render Secret File location `/etc/secrets/peoplepilot-staging-root-ca.pem`; confirm the provider’s CA and actual endpoint before using that path.

Before any application connection or migration, the database owner must verify the provider resource ID, hostname, database name, staging role, certificate/hostname verification, and that the new database has no application tables/data. No such verification occurred here. Keep `DATABASE_URL` only in Render’s protected API environment. Bound connection pooling to the database plan and the single API instance.

## 4. Prisma configuration and migrations — **NEEDS CONFIGURATION**

- Active schema: `apps/api/prisma/schema.prisma`; the datasource is PostgreSQL and reads `DATABASE_URL` from the environment.
- Active migration tree: **20** migration directories and 20 active `migration.sql` files were present.
- Two newest active migration files are currently untracked: `20261118170000_grant_org_admin_vendor_permissions/migration.sql` and `20261120100000_platform_plan_management_permission/migration.sql`. They need review and inclusion in an approved release if they belong to the release schema.
- A separate tracked `migrations.backup` tree and schema backups exist. They are not active migration inputs; exclude them from the deployment manifest.
- The API Prisma wrapper loads the root `.env` when invoked. That file was not opened, and no Prisma command was executed during this assessment.

Commands defined by the API package:

```powershell
pnpm --filter @hrm/api prisma:generate
pnpm --filter @hrm/api prisma:validate
pnpm --filter @hrm/api prisma:migrate:status
pnpm --filter @hrm/api prisma:migrate:deploy
```

`prisma:migrate:deploy` is a database-writing operation. Do not run it until an owner has verified the isolated `peoplepilot_staging` target and explicitly approved the migration. This read-only assessment did not validate the schema or migration results against a live database.

## 5. Environment-variable names — **NEEDS CONFIGURATION**

These are names only, derived from the API validator, application source, staging tools, and frontend source. **No values are included.** A variable is not automatically required just because code reads it; the notes distinguish production-required, optional/conditional, and one-time/local names.

### Vercel (frontend)

- `NEXT_PUBLIC_API_BASE_URL` — required HTTPS API origin.
- `NEXT_PUBLIC_URL` — stable public frontend origin used in verification flow.
- `HRM_NEXT_DIST_DIR` — set to `.next` for Vercel output.

### Render (long-running API service)

**Production-required by the current API validator/runtime:**

- `NODE_ENV`, `DEPLOYMENT_ENV`, `DATABASE_URL`, `JWT_SECRET`, `CORS_ORIGIN`, `AUTH_COOKIE_SAME_SITE`
- `EMAIL_PROVIDER_URL`, `EMAIL_PROVIDER_API_KEY` (paired; both required for production email delivery)
- `DOCUMENT_STORAGE_DIR`, `DOCUMENT_STORAGE_ENCRYPTION_KEY`
- `ATTENDANCE_STORAGE_DIR`, `ATTENDANCE_STORAGE_ENCRYPTION_KEY`
- `PAYMENT_PROVIDER_MODE` (production must explicitly select `payu` or `disabled`; `sandbox` is rejected)
- `PORT` is supplied by Render; the API also reads `API_PORT` as a fallback. Set `API_HOST` for binding.
- `NODE_VERSION` is a Render runtime setting, not an API-validator field.

**Optional or conditional API settings:**

- `API_PORT` (fallback when no platform `PORT` is supplied), `LOG_LEVEL`, `OUTBOX_POLL_INTERVAL_MS`, `PAYMENT_GRACE_PERIOD_DAYS`, `DOCUMENT_MAX_FILE_SIZE_MB`, `PUBLIC_APP_URL`
- `PAYU_ENV`, `PAYU_MERCHANT_KEY`, `PAYU_MERCHANT_SALT`, `PAYU_PAYMENT_URL`, `PAYU_VERIFY_PAYMENT_URL`, `PAYU_SUCCESS_URL`, `PAYU_FAILURE_URL`, `PAYU_WEBHOOK_URL` (configure only for an approved PayU sandbox; staging must not use live merchant credentials)
- `PAYMENT_WEBHOOK_SECRET`, `ORDER_ACCESS_SECRET`, `SUPPORT_EMAIL`
- `PROVISIONING_SERVICE_TOKEN` (only if the protected provisioning endpoint is actually used)
- `DEMO_MODE_ENABLED`, `DEMO_MODE_ALLOW_PRODUCTION` (the public demo-login path is gated; enabling production demo login requires a separate abuse/isolation review)

### One-time staging database/admin/demo operations (not long-running service defaults)

- `STAGING_DATABASE_HOST`, `STAGING_DATABASE_PORT`, `STAGING_DATABASE_CA_SHA256`
- `STAGING_DEMO_PROVISIONING_ENABLED`
- `STAGING_ADMIN_EMAIL`, `STAGING_ADMIN_PASSWORD`, `STAGING_ADMIN_BOOTSTRAP_SECRET`, `STAGING_ADMIN_BOOTSTRAP_SECRET_SHA256`

The staging code also contains a fixed expected database name (`peoplepilot_staging`); it is not an environment-variable name. Keep one-time bootstrap values out of the running API after the approved operation.

### Local development/E2E names (do not configure for the public service)

- `ALLOW_PEOPLE_PILOT_DEMO_SEED`, `DEV_ORG_NAME`, `DEV_ORG_SLUG`, `DEV_USER_EMAIL`, `DEV_USER_PASSWORD`
- `HRM_E2E_BACKUP_PATH`, `HRM_E2E_BACKUP_SHA256`, `HRM_E2E_MANIFEST_PATH`, `HRM_E2E_RUN_ID`
- CI also uses `CI`; it is not an application deployment secret.

## 6. CORS and API URL — **NEEDS CONFIGURATION**

The frontend’s `NEXT_PUBLIC_API_BASE_URL` is checked at build time and must be an HTTPS origin. The API uses `CORS_ORIGIN` and credentialed CORS. Production validation requires exact HTTPS origins—no wildcard and no path—and accepts a comma-separated allowlist. Set it to the exact approved Vercel staging origin(s), not a guessed or broad wildcard.

Choose stable HTTPS frontend/API domains and set `AUTH_COOKIE_SAME_SITE` after checking whether they are same-site. Cookie settings and browser third-party-cookie rules affect login persistence. The actual domains, CORS list, and cookie behavior have not been configured or browser-tested.

## 7. Private document and attendance storage — **NEEDS CONFIGURATION**

The application has encrypted storage code for documents and attendance evidence, but production requires durable private paths and keys. Use a private Render disk mounted at `/var/data` and configure:

- `DOCUMENT_STORAGE_DIR` under `/var/data/people-pilot/documents`
- `ATTENDANCE_STORAGE_DIR` under `/var/data/people-pilot/attendance`
- Separate staging-only `DOCUMENT_STORAGE_ENCRYPTION_KEY` and `ATTENDANCE_STORAGE_ENCRYPTION_KEY` values, stored in Render’s secret environment; the API expects 64 hexadecimal characters for each.

The code creates storage directories with restrictive permissions and enforces authorization when files are accessed. Documents default to 5 MB; `DOCUMENT_MAX_FILE_SIZE_MB` accepts 1–50 MB. Attendance images are limited to 5 MiB. Keep the disk private—never serve it as a public/static directory. Back up the PostgreSQL database, encrypted files, and matching encryption-key versions together. Local-disk storage requires one API instance until shared object storage and distributed coordination are implemented.

No persistent disk, upload, backup, or restore test is configured or verified.

## 8. Production build/start commands — **NOT VERIFIED**

| Package | Build/typecheck commands from package configuration |
|---|---|
| Shared | `pnpm --filter @hrm/shared build` (`tsc -p tsconfig.json`) |
| API | `pnpm --filter @hrm/api build` (Prisma generate-if-needed, then Nest build) |
| API start | `pnpm --filter @hrm/api start:prod` (`node dist/main`) |
| Web | `pnpm --filter @hrm/web build` (`next build`) |
| Vercel workspace build | `pnpm --filter @hrm/shared build && pnpm --filter @hrm/web build` |
| Render workspace build | `pnpm install --frozen-lockfile && pnpm --filter @hrm/shared build && pnpm --filter @hrm/api build` |

Root package configuration pins `pnpm@10.5.2` and requires Node `>=24.22.1 <25`; `.node-version` and CI also target Node `24.22.1`. The installed local versions observed were Node `24.22.0` and pnpm `10.5.2`, so this machine does not match the exact Node pin. A previous Windows web production-build attempt failed with `spawn EPERM`; this assessment did not retry it or bypass security. Earlier isolated API/shared build results are historical evidence, not a fresh run here. The workflow file uses Ubuntu and Node `24.22.1`, but it is untracked and was not run by this assessment. Linux success is therefore **not verified here**.

## 9. Health and readiness endpoints — **READY (implementation); NOT VERIFIED live**

- `GET /health` is a liveness check: it reports that the API process is responding.
- `GET /health/readiness` checks database connectivity and required schema capabilities, including `CommerceOutbox` and `TenantSubscription.priceId`. It returns HTTP 503 until those checks succeed.

Use `/health/readiness` as Render’s health-check path. No live service exists to test either URL, and health checks do not replace database identity/TLS verification.

## 10. Synthetic demo data — **NEEDS CONFIGURATION**

Do not run local demo seed commands against a hosted database. Existing development seed scripts require development mode and loopback hosts; some specifically target or reject `hrm_dev`. They are not a public staging-data procedure.

The repository has separate staging bootstrap and demo-provisioning source. It checks the pinned staging target and requires an explicit demo-provisioning authorization flag. The demo provisioner creates synthetic organizations/accounts and generates random account passwords into a protected local credentials file. That file must never enter Git, logs, Vercel, or Render artifacts. The staging provisioning source is currently untracked and must be reviewed before inclusion. These scripts write to the database and were not run.

Safe sequence after all security, database, and release approvals: create and verify the empty `peoplepilot_staging` database; apply reviewed migrations; run the reviewed one-time `staging:provision-demos` operation against that exact target; retain generated credentials in approved secure storage; verify only synthetic accounts, tenant isolation, and assigned roles; remove one-time authorization/bootstrap variables afterward. Keep payment mode disabled until an isolated sandbox is separately approved. Do not enable production demo login until its access controls, rate limits, and tenant behavior are reviewed.

## Release gates and next configuration owners

1. **Security — BLOCKED:** credential owner identifies/revokes any active or reused credential associated with `.dev-account-2`; related sessions are invalidated; repository owner approves coordinated history remediation. Do not push or deploy before this gate clears.
2. **Release source — NEEDS REVIEW:** preserve the 100 modified tracked and 94 untracked paths; create an approved minimal manifest. Review the two untracked active migrations and staging CLI source. Exclude credentials, all local `.env` values, logs, private reports, schema backups, and generated outputs.
3. **Infrastructure — NEEDS CONFIGURATION:** owners create only approved isolated Vercel/Render/PostgreSQL resources, configure secret stores and verified domains, and set private disk/backup policy. This assessment created none.
4. **Verification — NOT VERIFIED:** use the reviewed CI/build workflow and controlled synthetic staging smoke tests after approvals. No build, CI, database, migration, or deployment result is claimed from this assessment.

No GitHub, Vercel, Render, or other external service was contacted. No environment value was read or printed, and no database was accessed.
