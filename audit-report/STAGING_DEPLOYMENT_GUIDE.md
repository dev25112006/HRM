# People Pilot HRM Staging Deployment Guide

Status: preparation only. No cloud resources were provisioned, no deployment was made, no database was contacted, and no migration or seed command was run while preparing this guide. The documented configuration is ready for owner-approved manual resource provisioning; deployment remains gated on a reviewed release SHA. The current worktree contains extensive uncommitted changes, so do not expect Vercel or Render's connected Git branch to contain this workspace state until those changes are reviewed and released through the normal process. Database use also remains gated on account/region/cost approval and provider resource identity verification.

## 1. Isolated staging architecture

Use a Vercel Next.js frontend, one Render NestJS API instance, and a newly provisioned Render Postgres database in the same region. Attach a private persistent disk to the API for encrypted documents and attendance evidence. Send staging email to a controlled test inbox/sink. Keep PayU disabled initially; use test credentials only if sandbox checkout is approved.

This is a proposed topology, not an account or resource that exists yet. Suggested resource labels are `people-pilot-staging-web`, `people-pilot-staging-api`, and `people-pilot-staging-db`; use a database named `peoplepilot_staging`. Before creating anything, confirm the provider account, region, pricing, retention, and resource identifiers with the owner. Do not use the repository's Compose service: `docker-compose.yml` has a persistent local volume and defaults to `hrm_dev`. Do not use `.env`, `.env.example`, or any existing database target as a staging target.

For the new database, create it empty with unique staging-only credentials. Do not restore, clone, replicate, or import production or development data. Render Postgres external connections are TLS-encrypted and use publicly trusted certificates; Render does not publish a per-database CA bundle. Use the **external** database hostname from Render with Prisma 6.19.3's native engine, `sslmode=require&sslaccept=strict&sslcert=<absolute trusted root CA path>`. `sslmode=verify-full` is unsupported by Prisma 6 and must not be used. Render's internal Postgres certificates are self-signed and its documentation says internal connections do not support CA verification, so the internal URL is incompatible with this project's strict verified-TLS guard. Allowlist the API's Render outbound ranges (and a temporary operator IP only for approved local migration checks), never leave public access open. Upload the exact public root CA PEM as a Render secret file and use its SHA-256 digest in the staging CLI pin; keep a local copy for Prisma CLI checks. The certificate is public trust material, not a database credential.

The staging database is safe to use only after the database provider has confirmed the new resource identity and empty initialization, and the API's secret target has been checked against those exact values. No such database has been provisioned or verified as part of this preparation.

## 2. Repository build and hosting settings

The commands below are the package scripts in this checkout. Run installation from the workspace root. The API needs the shared workspace package built before Nest compilation.

### Vercel frontend

- Framework: Next.js.
- Root directory: `apps/web` (include files outside this directory so the workspace package and lockfile are available).
- In Project Settings → Build and Deployment, use Framework Preset **Next.js**, Root Directory **apps/web**, and enable **Include source files outside of the Root Directory in the Build Step** so the pnpm workspace, root lockfile, and `packages/shared` are available. The monorepo root is discovered by pnpm from the app directory; verify the Vercel build log shows the root `pnpm-lock.yaml` and the shared package.
- Install command: `pnpm install --frozen-lockfile` (use the pnpm 10.5.2 version in root `package.json`'s `packageManager`; do not use `npm install`).
- Build command: `pnpm --filter @hrm/shared build && pnpm --filter @hrm/web build` (both scripts exist in package manifests; pnpm resolves the workspace from `apps/web`).
- Output Directory: leave the framework default `.next`. Set build environment `HRM_NEXT_DIST_DIR=.next`; otherwise `apps/web/next.config.ts` selects `.next-production` for production builds, which differs from Vercel's standard Next output directory.
- Configure **Preview** environment variables for the staging project: `NEXT_PUBLIC_API_BASE_URL=https://<staging-api-host>` and `NEXT_PUBLIC_URL=https://<staging-web-host>`. Both are public browser/build values, never secrets. Use the HTTPS API origin only (no path, query, credentials, or trailing route); `next.config.ts` validates this for non-development builds. Keep `NEXT_PUBLIC_URL` exact because the email verification route uses it to construct redirects.
- Use a stable staging custom domain (or update API CORS when the chosen Vercel URL changes). Add that exact web origin to Render `CORS_ORIGIN`. Protect Vercel Preview deployments that expose staging data.
- Do not set production frontend variables to localhost or use the current developer `.env.local` values.

### Render API

- Create a **Web Service** from the repository and staging branch. Leave Root Directory blank (repository root); Render excludes files outside a configured root directory, and this build needs the root workspace and `packages/shared`. No `render.yaml` is checked in; configure the service in the dashboard to avoid an unreviewed Blueprint creating resources.
- Runtime: Node. Pin Render with `NODE_VERSION=24.22.1`; the root `.node-version` and CI use the same patch. The root `engines` range requires Node `>=24.22.1 <25`. Use pnpm 10.5.2 from the root `packageManager` field.
- Build command: `pnpm install --frozen-lockfile && pnpm --filter @hrm/shared build && pnpm --filter @hrm/api build`.
- Start command: `pnpm --filter @hrm/api start:prod` (package script runs `node dist/main`).
- Health check path: `/health/readiness`. `/health` is liveness only. Readiness checks database access and required commerce schema state and returns 503 if unavailable.
- Set `API_HOST=0.0.0.0`; Render supplies `PORT`, and the source listens on `PORT` first.
- Set instance count to one. The current local file storage and process-local rate limits are not shared across API instances.
- Attach a paid persistent disk at `/var/data`, initially 5 GB for staging. Set `DOCUMENT_STORAGE_DIR=/var/data/people-pilot/documents` and `ATTENDANCE_STORAGE_DIR=/var/data/people-pilot/attendance`; both storage classes create their directories recursively. Preserve the disk and the two encryption keys together across deploy/rollback. Render disks disable zero-downtime deploys, so schedule brief staging downtime. The app has no object-storage adapter; do not substitute ephemeral disk.
- Set health check path `/health/readiness`; monitor `/health` separately for liveness. Health endpoints are public and readiness requires a reachable DB plus migrated commerce/subscription schema.
- There is no Render API-specific build or start config file in the repository. Do not put migrations in Start Command or Pre-Deploy Command for this first rehearsal; use the gated manual migration procedure below.

### Render Postgres (recommended provider for this topology)

1. In Render Dashboard choose **New → PostgreSQL** in the same workspace/project environment and region as the API. Use a distinct resource name such as `people-pilot-staging-db`, database name exactly `peoplepilot_staging`, and a unique staging database user. Choose PostgreSQL **17** explicitly; Prisma 6.19.3 supports PostgreSQL 9.6 and newer, and 17 is the conservative current managed option for this migration rehearsal. Do not select a clone/restore source. Confirm the new resource is empty and record its Render resource ID.
2. Keep the database private to staging. Render Postgres uses port `5432`. From the database Info page record the **external** hostname, port, database name, user, and external URL without copying the URL into logs or this guide. Host and port are pinned independently as `STAGING_DATABASE_HOST` and `STAGING_DATABASE_PORT=5432` for the bootstrap/provisioning guard. Host must be the exact external DNS name (no IP, alias, comma list, or URL-encoded host); database name must be exactly `peoplepilot_staging`.
3. Render does not give each Postgres database a downloadable private CA. For external URLs it uses a publicly trusted TLS certificate (Render docs describe Render-managed TLS; the Render Postgres tutorial identifies Let's Encrypt). Obtain the matching public root trust certificate only after inspecting the database's served certificate chain. A local Node trust-store extraction is available when that chain terminates at ISRG Root X1:

   ```powershell
   node -e "const tls=require('node:tls'), crypto=require('node:crypto'), fs=require('node:fs'), {X509Certificate}=require('node:crypto'); const ca=tls.rootCertificates.find(p=>new X509Certificate(p).subject.includes('ISRG Root X1')); if(!ca) throw Error('ISRG Root X1 is absent from this Node trust store'); fs.writeFileSync('render-postgres-root-ca.pem',ca,{flag:'wx',mode:0o600}); console.log(crypto.createHash('sha256').update(ca).digest('hex'))"
   ```

   This writes public CA material only and prints its digest, not database credentials. If the served chain terminates at a different root, obtain that root PEM from its official CA repository, validate the SHA-256 fingerprint against the CA's published fingerprint, and use that file instead. Never treat an arbitrary leaf or downloaded certificate as trusted merely because it came from the server.
4. After recording the external host, verify certificate chain and hostname from an operator workstation using the trusted root file (this is a future preflight; do not run before the database exists):

   ```powershell
   openssl s_client -starttls postgres -connect "$($env:STAGING_DATABASE_HOST):5432" -servername "$env:STAGING_DATABASE_HOST" -verify_hostname "$env:STAGING_DATABASE_HOST" -verify_return_error -CAfile .\render-postgres-root-ca.pem
   ```

   Proceed only if OpenSSL reports `Verify return code: 0 (ok)` and the hostname matches. Check the root PEM separately with Node's `X509Certificate` and record its SHA-256 using `Get-FileHash .\render-postgres-root-ca.pem -Algorithm SHA256`; compare the digest against the value produced above. The staging guard additionally validates that the file is a currently valid CA certificate and that its digest matches `STAGING_DATABASE_CA_SHA256`.
5. In the API Render service, add the PEM as Environment → Secret Files with filename `peoplepilot-staging-root-ca.pem`; Render exposes it at `/etc/secrets/peoplepilot-staging-root-ca.pem`. Use the exact same PEM bytes and corresponding SHA-256 for `sslcert`/`STAGING_DATABASE_CA_SHA256`. Do not add a secret file to Vercel.
6. Use the database's external hostname for this TLS-verified connection. Set `DATABASE_URL` in Render's protected environment using the external URL, database `peoplepilot_staging`, unique staging credentials, and query parameters `sslmode=require&sslaccept=strict&sslcert=%2Fetc%2Fsecrets%2Fpeoplepilot-staging-root-ca.pem`. URL-encode username/password and the certificate path as needed. Do not include `host`, `sslrootcert`, duplicate parameters, or `sslmode=verify-full`; the reviewed CLI guard rejects unsupported overrides and the Prisma 6 URL parser does not support `verify-full`.
7. Under the database's external access/IP allowlist settings, allow the Render API service's outbound ranges. In the API service details use **Connect → Outbound** and copy all region ranges; Render's shared ranges can include traffic from other Render services in that region, so use dedicated outbound IPs if the owner approves their extra cost and least-privilege isolation is required. For an approved local Prisma status/migration command, temporarily add only the operator's current public IP, then remove it immediately after the maintenance window. Do not leave `0.0.0.0/0` open. Verify the provider resource ID and database identity again before any CLI database connection.

Render external PostgreSQL connections use TLS 1.2 or higher and port 5432. Render's same-region internal URL is private-network optimized, but its internal certificates are self-signed and the provider documents that they do not support CA verification; it therefore does not satisfy the strict CA validation required by this repository's staging guard. The selected external connection keeps certificate and hostname verification while the DB inbound allowlist limits network sources.

#### Cost estimate (USD, checked 2026-11-20)

These are provider list-price estimates, not a purchase or quote. Confirm region, account, storage, taxes, backup, and usage in the dashboards before approving resources. See the current [Render pricing](https://render.com/pricing) and [Vercel pricing](https://vercel.com/pricing):

- Render API: $25/month for the recommended 1 CPU / 2 GB single staging instance.
- Render Postgres: $19/month for 0.5 CPU / 1 GB RAM, with 1 GB storage included.
- Render disk: $1.25/month for a 5 GB disk at $0.25/GB-month; persistent disks require paid web service compute.
- Render subtotal: approximately $45.25/month before taxes, bandwidth, extra database/snapshot storage, and add-ons.
- Vercel Hobby is $0 but limited to personal, non-commercial use. For this SaaS project budget Vercel Pro at $20/month, which includes $20 usage credit and one deploying seat; additional usage/seats may cost more.
- Estimated starting total: approximately $65.25/month before taxes/usage and any email, domain, PayU, or optional dedicated egress IP charges. Render currently lists dedicated outbound IP sets at $100/month. No account-specific discounts or regional charges were checked.

#### Configuration compatibility notes

- Neither `render.yaml` nor `vercel.json` exists in the repository. The settings above are dashboard values; no auto-provisioning Blueprint was added.
- `apps/web/next.config.ts` defaults production output to `.next-production`. Set Vercel build variable `HRM_NEXT_DIST_DIR=.next` and leave Output Directory on the Next.js framework default `.next`.
- The root `.node-version`, `package.json` engine range, CI, and Render pin use Node 24.22.1; Vercel should select the 24.x major line. The root `packageManager` pins pnpm 10.5.2; the engine range permits compatible pnpm 10 versions starting at 10.5.2. Verify runtime versions in build/deploy logs.
- The repository Compose file configures PostgreSQL only; no Node Dockerfile or containerized API runtime is checked in. It does not set the API Node version. Keep it that way unless a separately reviewed Docker deployment is introduced.
- Render's persistent disk disables zero-downtime deploys. Single-instance file storage and process-local rate limiting are not horizontally scalable. Do not add API replicas until shared object storage and distributed rate limiting are implemented and tested.
- `DATABASE_URL` must reference the external Render host with strict TLS verification and the CA secret-file path; the internal Render URL's self-signed certificate does not meet this repository's pinned CA verification requirement.

### Domains, cookies, CORS

Use HTTPS for both applications and preferably custom domains under the same site (for example, `staging.example.com` and `api-staging.example.com`). Set `CORS_ORIGIN` to the exact frontend origin, with no wildcard or path. The API enables credentialed CORS and checks origins on cookie mutations. Set `AUTH_COOKIE_SAME_SITE=lax` for same-site subdomains. If the approved domain arrangement is cross-site, assess browser third-party-cookie restrictions before choosing `none`; `none` requires Secure cookies. The API sets production cookies Secure and HttpOnly. Do not rely on a browser-only CORS check as authorization.

## 3. Staging environment variables

Set variables in each provider's protected environment-variable/secret interface. Do not place secrets in this guide, Git, build logs, or Vercel frontend variables. Do not share production secrets with staging.

### API (Render)

Required by the current API validator or production runtime:

- `NODE_ENV=production`
- `DEPLOYMENT_ENV=staging`
- `PORT` (Render supplies this; API listens on `PORT`, defaulting to 4000)
- `API_HOST=0.0.0.0` (Render web service bind host)
- `NODE_VERSION=24.22.1` (Render runtime pin; keep aligned with `.node-version` and CI)
- `DATABASE_URL` — new `peoplepilot_staging` target, unique staging credentials, TLS enabled and certificate verified
- `JWT_SECRET` — independently generated staging secret, at least 32 characters
- `CORS_ORIGIN` — exact HTTPS frontend origin(s), comma-separated if there is more than one
- `AUTH_COOKIE_SAME_SITE=lax` for same-site frontend/API domains; change only after domain and browser behavior review
- `EMAIL_PROVIDER_URL` and `EMAIL_PROVIDER_API_KEY` — staging provider or controlled sink; both are required in production mode
- `DOCUMENT_STORAGE_DIR` and `ATTENDANCE_STORAGE_DIR` — absolute paths on the private persistent mount
- `DOCUMENT_STORAGE_ENCRYPTION_KEY` and `ATTENDANCE_STORAGE_ENCRYPTION_KEY` — separate staging-only 64-character hex keys; keep durable and backed up securely
- `PAYMENT_PROVIDER_MODE=disabled` for initial staging until sandbox setup is explicitly approved
- `PAYU_ENV=test` when PayU sandbox is enabled; never use production merchant credentials in staging

Optional API settings include `LOG_LEVEL`, `OUTBOX_POLL_INTERVAL_MS`, `PAYMENT_GRACE_PERIOD_DAYS`, `DOCUMENT_MAX_FILE_SIZE_MB`, `API_HOST`, and `API_PORT`. `PUBLIC_APP_URL`, `PAYU_MERCHANT_KEY`, `PAYU_MERCHANT_SALT`, `PAYU_SUCCESS_URL`, and `PAYU_FAILURE_URL` are required when `PAYMENT_PROVIDER_MODE=payu`; the application also supports optional `PAYU_PAYMENT_URL`, `PAYU_VERIFY_PAYMENT_URL`, and `PAYU_WEBHOOK_URL`. Use HTTPS staging callback URLs and the provider's test endpoints/credentials. `PAYMENT_WEBHOOK_SECRET` and `ORDER_ACCESS_SECRET`, when configured, must be unique staging values. Never enable the app's synthetic sandbox provider in production mode; the validator rejects that mode.

### API values (Render)

For this Render layout configure `DATABASE_URL` as the external Render URL for `peoplepilot_staging`, port 5432, with exactly one each of `sslmode=require`, `sslaccept=strict`, and `sslcert=/etc/secrets/peoplepilot-staging-root-ca.pem`. Set `DOCUMENT_STORAGE_DIR=/var/data/people-pilot/documents`, `ATTENDANCE_STORAGE_DIR=/var/data/people-pilot/attendance`, `API_HOST=0.0.0.0`, `AUTH_COOKIE_SAME_SITE=lax`, and `PAYMENT_PROVIDER_MODE=disabled`. Render supplies `PORT`. Upload the CA PEM under Environment -> Secret Files as `peoplepilot-staging-root-ca.pem`. Use new staging-only JWT, email, and separate storage-encryption secrets. Keep `STAGING_DATABASE_*` and bootstrap-secret values in the protected operator environment for the one-time CLI jobs; do not add them to the running API unless a reviewed operator task explicitly needs them.

### Frontend (Vercel)

Set `HRM_NEXT_DIST_DIR=.next` so the custom Next.js production `distDir` matches Vercel's Next.js default output path.

- `NEXT_PUBLIC_API_BASE_URL` — HTTPS origin of the staging API. It is public and compiled into the browser bundle; never put secrets here.
- `NEXT_PUBLIC_URL` — if used by the web verification flow, set it to the HTTPS staging frontend origin.

Search the current frontend for any additional `NEXT_PUBLIC_*` reads before deployment; provide only public values. Keep server-side secrets in the API provider.

## 4. Safe migration rehearsal

The migration directory currently contains 20 ordered migrations, ending with `20261120100000_platform_plan_management_permission`. Static review found no `DROP`, `TRUNCATE`, or `DELETE FROM` statements. This is not proof that the SQL is lock-free or compatible with an unknown database, and no applied migration status is known. Rehearse only on the newly created empty staging database after its resource and target are verified. Never run these steps against `hrm_dev`, production, or another existing database.

The ordered directory names in this checkout are:

1. `01_init_hrm_foundation`
2. `02_add_saas_platform_foundation`
3. `20261030170247_add_platform_invitation_foundation`
4. `20261104230600_add_leave_management_models`
5. `20261105000000_add_recruitment_payroll_models`
6. `20261105010000_seed_leave_permissions`
7. `20261115090000_add_provisioning_idempotency`
8. `20261115103000_paid_onboarding_commerce`
9. `20261115120000_vendor_management_settings`
10. `20261115140000_attendance_photo_location`
11. `20261115150000_grant_hr_vendor_permissions`
12. `20261116090000_employee_document_management`
13. `20261116110000_password_reset_tokens`
14. `20261116120000_documents_role_consolidation`
15. `20261116130000_hr_manager_document_requirements`
16. `20261117120000_link_subscription_price`
17. `20261117170000_subscription_billing_flow`
18. `20261117180000_manual_customer_provisioning`
19. `20261118170000_grant_org_admin_vendor_permissions`
20. `20261120100000_platform_plan_management_permission`

### Provisioning gate and target check

1. Obtain explicit owner approval to create the named staging database and any paid hosting resources. Have the database provider confirm its resource ID, hostname, database name, region, TLS configuration, and that it is newly initialized and empty.
2. Put the staging-only connection string in the API provider's secret store. Do not echo it or run commands with shell tracing enabled.
3. Before running Prisma, compare the configured host and database name to the provider's confirmation, verify the name is exactly `peoplepilot_staging`, reject `hrm_dev` and production-like names/hosts, and confirm TLS certificate verification is enabled. The check must inspect the secret in memory and print only host, database name, and TLS mode, never user, password, or full URL.
4. Use the provider's read-only SQL console to confirm `current_database()` is `peoplepilot_staging`, the connected identity is the unique staging user, TLS is active (`pg_stat_ssl`), and there are no application tables/data before migration. Confirm the database is the new resource by its provider resource ID; an empty-looking database alone does not establish isolation.
5. If any check differs or cannot be proven, stop. Do not use Prisma status or any connection command until the target is confirmed.

The following are read-only checks for the provider SQL console; run them only after the resource and target gate above. Do not paste connection strings into a terminal transcript or SQL console.

```sql
SELECT current_database(), current_user;
SELECT ssl, version, cipher
FROM pg_stat_ssl
WHERE pid = pg_backend_pid();
SELECT schemaname, tablename
FROM pg_tables
WHERE schemaname NOT IN ('pg_catalog', 'information_schema')
ORDER BY schemaname, tablename;
```

Before migration the third query should show no application tables. Verify TLS certificate validation in the provider's connection configuration; `pg_stat_ssl` confirms encryption, not certificate identity validation.

### Migration commands (run only after the gate)

Run from the workspace root in PowerShell, with the verified staging-only `DATABASE_URL` injected temporarily into the shell or supplied through a protected environment. For Prisma 6 use `sslmode=require`, `sslaccept=strict`, and an absolute `sslcert` path to the provider CA certificate. Do not print the URL or put it on the command line or in a committed file.

```powershell
pnpm db:validate
pnpm db:migrate:deploy
pnpm db:migrate:status
pnpm db:validate
```

`db:migrate:deploy` applies the committed Prisma migration sequence. Run it only against the verified, new, empty staging database. Capture command exit codes and sanitized output in the staging change record. Do not run `db:migrate:dev`, `db:up`, seed commands, `db push`, reset commands, or deploy against any other database during this rehearsal.

After deploy, use the provider's read-only SQL console to verify the critical tables exist: `Organization`, `User`, `OrganizationMembership`, `EmployeeProfile`, `AttendanceRecord`, `LeaveApplication`, `TenantSubscription`, `SubscriptionPlan`, `PlanPrice`, `CommerceOrder`, `CommercePayment`, `CommerceOutbox`, `Vendor`, `EmployeeDocument`, and `PasswordResetToken`. Inspect `pg_indexes` for the expected primary, unique, tenant-scope, idempotency, and lookup indexes declared by the Prisma schema/migrations; compare definitions rather than assuming names. Confirm migration status reports no pending migrations and schema validation passes. Record resource ID, database name, migration command result, status result, validation result, table/index check result, operator, and timestamp without recording credentials.

No migration command was run for this preparation. No database status or schema result is known.

## 5. Demo organizations and account bootstrap

The existing `demo:seed:subscriptions` script (`apps/api/src/dev/seed-subscription-demos.ts`) is explicitly restricted to `NODE_ENV=development`, loopback hosts, and a disposable database; it rejects remote databases and `hrm_dev`. It is therefore **not** a staging seeder. `demo:seed` and `demo:seed:super-admin` are also local development tools; do not run them against staging. They are not a staging provisioning method.

The subscription demo script declares these expected plan configurations, but they have not been verified against a populated staging catalogue:

| Demo organization | Plan key | Intended seat ceiling | Script's expected monthly pricing/config |
| --- | --- | ---: | --- |
| Professional Demo Organization | `professional` | 10 users | INR 1,399 flat + INR 45 per user |
| Enterprise Demo Organization | `enterprise` | 50 users | INR 2,799 flat + INR 59 per user |

Treat these values as script expectations only. After staging bootstrap, a platform administrator must inspect the actual active plans, price versions, modules, and limits in the platform UI/API and verify them before creating demo organizations. Never modify plan pricing or entitlements as part of the migration rehearsal.

The repository now includes CLI-only staging initialization commands. The initial administrator bootstrap refuses production deployment markers, any database name other than `peoplepilot_staging`, any host other than the explicitly pinned staging host, unverified TLS modes, an existing platform account/role, or an already consumed marker. Demo provisioning requires the bootstrap marker, refuses pre-existing reserved organizations/accounts, reads plans/prices/seat entitlements from the catalog, and creates non-billing `TRIAL` subscriptions. These commands have not been run; the plan catalogue and demo records remain unverified until a new staging database is provisioned, migrated, and approved for initialization.

The demo provisioning command writes generated login credentials to the ignored repository-root file `.staging-demo-credentials.json`, sets restrictive file permissions before writing any passwords, and refuses to overwrite an existing file. On Windows it replaces the file ACL with a protected ACL granting full control only to the current account; on Unix it uses mode `0600`. If a write fails after permissions are restricted, the command retains the file because it may contain credentials and the database commit state may be uncertain. Transfer credentials only through an approved secret manager and remove the local file securely when no longer needed.

### Staging-only initialization commands

These commands are for the operator's PowerShell session after the new database is provisioned, its resource ID/host/port/database/TLS/empty state are verified, and migrations have been applied using the procedure above. They were not executed during this review. Load secrets from the approved secret store; do not paste them into shell history or print them. `STAGING_DATABASE_HOST` and `STAGING_DATABASE_PORT` must exactly match the provider-confirmed new staging target. Set `STAGING_DATABASE_CA_SHA256` to the separately recorded SHA-256 digest of the provider CA file. `DATABASE_URL` must name only `peoplepilot_staging` and use Prisma 6's `sslmode=require`, `sslaccept=strict`, and an absolute `sslcert` path to that readable CA file.

Required admin bootstrap environment:

- `NODE_ENV=production`
- `DEPLOYMENT_ENV=staging`
- `STAGING_DATABASE_HOST`, `STAGING_DATABASE_PORT`, `STAGING_DATABASE_CA_SHA256`, and staging-only `DATABASE_URL` with strict CA verification
- `STAGING_ADMIN_EMAIL` and `STAGING_ADMIN_PASSWORD` (explicit operator-supplied credentials; password at least 16 characters)
- `STAGING_ADMIN_BOOTSTRAP_SECRET` (one-time random secret generated from at least 32 random bytes, typically 43 or more base64url characters)
- `STAGING_ADMIN_BOOTSTRAP_SECRET_SHA256` (preconfigured lowercase/uppercase SHA-256 digest of that secret)

The Platform Super Admin bootstrap ensures only the six platform permission definitions needed for platform administration exist, without changing existing definitions, then grants those permissions to the new platform role: `platform.tenants.view`, `platform.tenants.manage`, `platform.plans.manage`, `platform.users.view`, `platform.users.manage`, and `platform.documents.view`. It records a one-time database marker and refuses subsequent runs. The bootstrap secret is not logged or stored; remove its environment values from the operator session after the command.

```powershell
pnpm --filter @hrm/api staging:bootstrap-admin
Remove-Item Env:STAGING_ADMIN_PASSWORD, Env:STAGING_ADMIN_BOOTSTRAP_SECRET, Env:STAGING_ADMIN_BOOTSTRAP_SECRET_SHA256
```

After administrator login, verify active Professional and Enterprise catalog entries and their real entitlements. Demo provisioning requires these environment variables:

- `NODE_ENV=production`
- `DEPLOYMENT_ENV=staging`
- `STAGING_DATABASE_HOST`, `STAGING_DATABASE_PORT`, `STAGING_DATABASE_CA_SHA256`, and staging-only `DATABASE_URL` with strict CA verification
- `STAGING_DEMO_PROVISIONING_ENABLED=YES` for the explicitly approved run

```powershell
pnpm --filter @hrm/api staging:provision-demos
Remove-Item Env:STAGING_DEMO_PROVISIONING_ENABLED
```

The demo command generates six 36-byte random passwords and stores them only in the protected, gitignored local credentials file. The database contains the existing scrypt password hashes. The command creates tenant-scoped Organization Admin, HR Manager, and Employee memberships/profiles for both demo organizations. A repeated command verifies the marker, roles, hashes, catalog limits, and trial status without overwriting organizations. If a run fails after the credentials file is created, the command retains the protected file because commit status may be uncertain; verify database state before any manual cleanup. If the file is lost after successful provisioning, the safe recovery is a deliberate staging-only account reset workflow, not rerunning with replacement credentials.

Both commands also require an already generated Prisma client and completed migrations. They do not apply migrations, create payment records, or invoke payment verification. The existing development demo seed commands remain local-only and must not be used for staging.

Demo login must remain unavailable in production. Do not set development/demo-login flags or use local demo credentials in production.

## 6. Staging smoke-test checklist

Run these only after deployment, staging account bootstrap, and test data creation. None were executed during preparation; no case below is marked passed.

- [ ] Platform Super Admin can log in, view organizations, and manage plan catalogue; organization roles cannot access platform management.
- [ ] Organization Admin, HR, and Employee can log in to the intended organization; their permissions match the role policy. HR and Employee cannot modify subscription state.
- [ ] Tenant isolation: Organization A cannot read, update, delete, export, or fetch files belonging to Organization B; test guessed IDs and API calls directly.
- [ ] Subscription catalogue shows actual staging values. Verify Professional max users = 10 and Enterprise max users = 50; verify flat plus per-user monthly pricing against the approved catalogue. Test seat count and pending invitation reservation at the limit and one over the limit.
- [ ] Organization Admin can view its subscription and only supported organization subscription actions; verify checkout/scheduled change, renewal-date validation, cancellation, and scheduled-change cancellation as applicable. Verify downgrade occurs at the scheduled date and no direct plan activation occurs.
- [ ] Employee creation succeeds within plan capacity and is rejected at the seat limit without crossing tenant boundaries.
- [ ] Attendance: HTTPS camera capture requires an image; invalid/oversized image is rejected; location is optional for Professional and required for Enterprise according to verified plan entitlements. Test browser permissions and encrypted evidence retrieval.
- [ ] Leave: employee submits a request, authorized HR/Admin reviews and approves/rejects it, balances/reservations update, and another tenant cannot access it.
- [ ] Recruitment: authorized HR can create job openings and manage candidate/application/interview/offer workflow; employee access is denied where policy requires.
- [ ] Payroll: authorized roles can access and calculate/review test payroll records; employee and cross-tenant access is denied. Do not initiate real disbursement.
- [ ] Vendor management: authorized role can manage vendors; unauthorized role and other tenant are denied.
- [ ] Document management: upload, encryption, download/readback, review, role restrictions, and cross-tenant denial work; verify files survive API redeploy/restart and that storage keys remain available.
- [ ] PayU sandbox checkout: use test credentials only; verify server-calculated amount, success/failure paths, invalid hash rejection, amount mismatch rejection, duplicate callback/idempotency handling, and server-side Verify Payment. A callback alone must not activate a subscription; only verified captured payment may do so. Do not make real payments.
- [ ] Password reset: generic response avoids account enumeration, test email reaches controlled sink, token expires and is single-use, and old sessions are invalidated according to policy.
- [ ] Permission restrictions: directly call protected endpoints as Employee, HR, Organization Admin, and unauthenticated users; confirm expected 401/403 and no unauthorized mutation.
- [ ] Health: `/health` responds for liveness; `/health/readiness` is 200 only after the new database/schema are ready and returns failure when readiness dependencies are unavailable.

Record actual results with timestamps, role/account identifiers that are non-secret, request IDs, and sanitized errors. Never record passwords, tokens, payment hashes, or connection strings.

## 7. Backup and rollback

Before migration rehearsal, enable an appropriate staging backup/snapshot policy and confirm restore procedures. For production later, take a verified pre-migration backup and separately back up encrypted file storage with its keys in a protected recovery system.

For a failed staging deploy, stop traffic or disable the staging service, capture sanitized logs and migration status, and roll back the frontend/API to the last known-good provider deployment. Do not attempt destructive down migrations or reset the database. If schema state must be discarded, preserve evidence and restore into a newly provisioned disposable staging database from a known-good snapshot, after explicit approval; never repurpose `hrm_dev` or production. Keep file storage and its matching encryption keys paired. Verify readiness and smoke tests before reopening traffic.

## 8. Manual setup and approval gates

Requires owner approval before action:

1. Create the new managed PostgreSQL database and any paid Vercel/Render/database resources. Review provider pricing, region, backups, retention, and resource IDs first.
2. Establish and verify unique staging DB credentials, the external endpoint allowlist, TLS/CA validation, and empty database state.
3. Create Vercel/Render projects, configure domains and HTTPS, allocate private persistent storage, and set protected environment values.
4. Choose a staging email sink/provider and supply staging-only credentials.
5. Approve PayU sandbox use and provide test merchant configuration if checkout is part of staging acceptance.
6. Approve the one-time Platform Super Admin bootstrap and demo provisioning after the database target, CA pin, catalog, and protected credentials workflow are reviewed.
7. After each approval/setup, follow the target verification and migration gates above. No automatic deployment or database modification is authorized by this guide.

## 9. Exact staging provisioning and release sequence

This sequence is for the future operator after account and cost approval. No step was executed in this preparation task.

1. Confirm the Render workspace, region, service plan, Postgres plan, disk size, backup/retention, and domain ownership. Prefer Singapore if available to both Render services and the DB for an India-focused staging audience; put the API and DB in the same region. Record the accepted estimate and owner.
2. Create a new Render Postgres resource in that region, PostgreSQL 17, exact database name `peoplepilot_staging`, and unique staging-only credentials. Do not clone or restore data. Initially allow only the operator workstation's current public IP so it can perform the approved migration check; do not leave broad external access. Verify resource ID, empty state, external host, database name and port before using its URL.
3. Verify the served external PostgreSQL TLS certificate and hostname using the trusted CA procedure in section 2. Prepare the local CA path, SHA-256 digest, and connection URL without displaying credentials.
4. Create the Render API Web Service from the reviewed branch in the same region, with repository root, Node runtime, `NODE_VERSION=24.22.1`, one instance, build/start commands above, and auto-deploy disabled after initial service setup. Render performs an initial deploy when a service is created. Until production environment values are configured, startup must fail closed at environment validation; do not attach a public domain. Record outbound CIDRs from **Connect -> Outbound**.
5. Add the API outbound CIDRs to the database's external IP allowlist. Keep the operator IP temporarily. Before any Prisma connection, independently verify external resource ID/target, hostname, port, database name, unique staging DB user, TLS chain and strict URL parameters. Use a local absolute `sslcert` path for Prisma CLI commands and the same CA bytes/digest as the Render secret file. Run only the read-only SQL identity/TLS/empty checks first.
6. Only after those checks pass, run `pnpm db:validate`, `pnpm db:migrate:deploy`, `pnpm db:migrate:status`, and `pnpm db:validate` against this new empty staging database. Confirm critical tables and indexes; capture sanitized results. No migration runs automatically on API startup, Render start, or Vercel build.
7. Create a Vercel project from the same reviewed branch: Next.js preset, root `apps/web`, include files outside the root, pnpm install command, shared/web build command, default `.next` output, and Preview environment variables `NEXT_PUBLIC_API_BASE_URL`, `NEXT_PUBLIC_URL`, `HRM_NEXT_DIST_DIR=.next`. Assign a stable staging domain; then set Render `CORS_ORIGIN` to that exact HTTPS origin. Keep Vercel Production variables/domain separate.
8. Remove the operator IP from the DB allowlist after local migration/status checks; retain the Render API CIDRs. Upload the CA PEM to Render API Secret Files as `peoplepilot-staging-root-ca.pem`, configure API secrets and `DATABASE_URL` using `/etc/secrets/peoplepilot-staging-root-ca.pem`, and attach the persistent disk/storage paths. Review configuration before triggering the successful API deploy.
9. Verify `/health` (liveness) and `/health/readiness` (DB and required schema). Verify Vercel Preview HTTPS, redirect origins, credentialed CORS, cookie behavior, email sink, and file storage persistence. Keep `PAYMENT_PROVIDER_MODE=disabled` until PayU sandbox is approved.
10. After the database and catalogue are verified, perform the reviewed one-time Platform Super Admin bootstrap, then staging demo provisioning. Run the full smoke-test list and record actual outcomes; this preparation did not run those checks.

## 10. Deployment rollback

If a build fails, keep the last successful version and fix the reviewed commit before retry. If runtime health/readiness fails, stop promotion and use Render's and Vercel's dashboard rollback to the previous successful deployment. Render persistent disks disable zero-downtime deploys, so expect an API interruption. Because migrations run before application deploy, only roll back application binaries when they remain compatible with the migrated schema; never issue ad hoc down-migrations, reset, or `db push`. For a disposable staging database that must be discarded, preserve sanitized evidence and request approval to create a different new empty staging DB. For files, restore an approved persistent-disk snapshot together with the exact matching document and attendance encryption keys. Reconfirm readiness and smoke tests before resuming use.
