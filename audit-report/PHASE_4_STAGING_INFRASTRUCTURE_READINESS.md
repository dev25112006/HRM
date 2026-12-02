# People Pilot — Phase 4 Staging Infrastructure Readiness

**Status:** Preparation only — no provider account was accessed, no resource was created, no database was contacted, and no secrets were generated or changed.  
**Review date:** 2026-11-20.  
**Scope:** staging frontend/API/database/storage/backup configuration for a first isolated staging deployment.

## Readiness decision

The repository contains enough configuration to prepare Vercel, Render, and an isolated PostgreSQL target, but infrastructure is **not yet provision-ready**. The worktree contains extensive uncommitted changes; only an owner-reviewed, released Git revision can be deployed. Phase 2 still lacks Linux/hosted production build evidence, and the Phase 1 credential/log findings remain owner actions. Select region/cost/backup policy and approve new resources before provisioning.

This is a manual runbook. No instructions below were executed. Do not use `hrm_dev`, any production database, or the root `.env` as a staging target.

## 1. Vercel staging frontend

### Verified repository settings

- App: `apps/web`; Next.js 15.5.28.
- Root package pins pnpm `10.5.2`; `apps/web` depends on workspace package `@hrm/shared`.
- Scripts: `build` = `next build`; `start` = `next start -p 3000`; `typecheck` = `tsc --noEmit`; shared build = `pnpm --filter @hrm/shared build`.
- `apps/web/next.config.ts` requires `NEXT_PUBLIC_API_BASE_URL` to be an HTTPS origin at non-development build time. Default production `distDir` is `.next-production`; set `HRM_NEXT_DIST_DIR=.next` for Vercel and leave the framework output directory at `.next`.
- `NEXT_PUBLIC_URL` is read by the email-verification redirect. `NEXT_PUBLIC_*` values are public and compiled into browser output. Never put API credentials, database URLs, JWT/payment/email/storage secrets, CA material, or bootstrap credentials in Vercel.
- No `vercel.json` exists. Use dashboard settings.

### Exact dashboard setup

1. After an owner-approved release revision exists in Git, create a **separate staging Vercel project** and import the reviewed repository. Do not deploy local uncommitted work.
2. **Settings → Build and Deployment**:
   - Framework Preset: **Next.js**.
   - Root Directory: `apps/web`.
   - Enable **Include source files outside of the Root Directory in the Build Step**, so the workspace root, `pnpm-workspace.yaml`, `pnpm-lock.yaml`, and `packages/shared` are available.
   - Install Command: `pnpm install --frozen-lockfile`.
   - Build Command: `pnpm --filter @hrm/shared build && pnpm --filter @hrm/web build`.
   - Output Directory: leave framework default `.next`; do not set `dist` or `.next-production`.
   - Select Node **24.x** if the project exposes a Node runtime selector; Vercel's selection is a major line rather than exact patch pin.
3. **Settings → Git**: use the approved staging branch as a Preview branch. Do not make staging the Production Branch or promote the staging project to production.
4. **Settings → Environment Variables**, Preview scope and staging branch:
   - `NEXT_PUBLIC_API_BASE_URL`: HTTPS origin of the staging Render API, no credentials/path/query/fragment.
   - `NEXT_PUBLIC_URL`: stable HTTPS staging frontend origin for email-verification redirects.
   - `HRM_NEXT_DIST_DIR`: `.next` (build setting; non-secret).
5. Keep Production-scope values in the actual production project, separate from Preview. Do not set backend secrets in Vercel or under any `NEXT_PUBLIC_` name.
6. Add/verify a stable HTTPS staging domain. Set API `CORS_ORIGIN` to this exact origin. Protect Preview deployments that can expose staging data.
7. On the first authorized deployment, check build logs for workspace root/lockfile, shared package build, Next build output and Node version. This has not been done.

Vercel documents these dashboard controls in [Build Configuration](https://vercel.com/docs/builds/configure-a-build), [Monorepo FAQ](https://vercel.com/docs/monorepos/monorepo-faq), and [Environment Variables](https://vercel.com/docs/environment-variables). The repository-specific commands above were verified against package scripts.

## 2. Render staging API

### Verified repository settings

- API: `apps/api`, NestJS. `build` runs `node scripts/prisma.cjs generate-if-needed && nest build`; `start:prod` runs `node dist/main`.
- Build from workspace root: `pnpm install --frozen-lockfile && pnpm --filter @hrm/shared build && pnpm --filter @hrm/api build`.
- `apps/api/nest-cli.json` sets `deleteOutDir: true`; build only in a clean deploy workspace where replacing `apps/api/dist` is expected.
- `main.ts` listens on Render `PORT` first, then `API_PORT`; host defaults to `0.0.0.0`.
- Liveness: `GET /health`. Readiness: `GET /health/readiness`, 503 until DB, `CommerceOutbox`, and `TenantSubscription.priceId` checks pass.
- Local file storage and process-local controls require **one API instance**. No migration belongs in Build, Start, or auto-deploy commands.
- No `render.yaml` exists. Configure the dashboard service.

### Exact dashboard setup

1. After owner approval and a reviewed Git revision, choose **New → Web Service**, connect the repository and staging branch. Leave Root Directory blank at repository root; `apps/api` would exclude workspace/shared files.
2. Runtime: Node. Set `NODE_VERSION=24.22.1` (the current Render guide/runtime version), but first reconcile this with CI's current Node `24.22.0` pin. Root `engines.node` is only `>=20` and is not a useful pin.
3. Configure:
   - Build: `pnpm install --frozen-lockfile && pnpm --filter @hrm/shared build && pnpm --filter @hrm/api build`
   - Start: `pnpm --filter @hrm/api start:prod`
   - Health check: `/health/readiness`
   - Instances: **1**.
4. Attach one private persistent disk at `/var/data`; configure:
   - `DOCUMENT_STORAGE_DIR=/var/data/people-pilot/documents`
   - `ATTENDANCE_STORAGE_DIR=/var/data/people-pilot/attendance`
5. Set `API_HOST=0.0.0.0`; Render supplies `PORT`. Set `CORS_ORIGIN` to the exact HTTPS staging frontend origin. Use `AUTH_COOKIE_SAME_SITE=lax` only when app/API domains are same-site (e.g. subdomains under the same registrable domain). Cross-site `none` requires Secure cookies and browser testing.
6. Confirm service UID can read/write under the disk mount and directories/files remain private. Add CA as Render **Environment → Secret Files**, filename `peoplepilot-staging-root-ca.pem`; Render exposes it as `/etc/secrets/peoplepilot-staging-root-ca.pem`.
7. Configure server variables in Section 4. Keep one-time bootstrap/demo values out of the long-running service; use an authorized short-lived operator environment/job.
8. Disable auto-deploy until all manual gates below are approved. Do not create a service during preparation. Persistent disk deploys can cause downtime.
9. After an approved deploy, test `/health`, `/health/readiness`, one authorized upload/read of each file type, and file persistence across an approved restart.

Render docs: [Language Support](https://render.com/docs/language-support), [Environment Variables and Secrets](https://render.com/docs/configure-environment-variables), and [Persistent Disks](https://render.com/docs/disks). Commands/paths are from `apps/api/package.json`, `main.ts`, health and storage code.

## 3. Isolated PostgreSQL staging database

- Create a **new managed database** with logical name exactly `peoplepilot_staging`, separate resource label, and new unique staging credentials. Never clone, restore, replicate or import production/development data.
- Verify provider/workspace/region, resource ID, creation state, external hostname, port, logical database name and fresh empty status before configuring any client. Record IDs/host/name only, never credentials or full connection URLs.
- Select PostgreSQL **17** explicitly as a conservative supported version for Prisma 6.19.3 and the migration rehearsal. Render currently offers versions 13–18 for new DBs; Prisma supported versions include 17/18. Version 17 is a conservative compatibility recommendation, not an application-tested result. If selecting 18, first rehearse migrations/build against a disposable isolated database and confirm Prisma 6.19.3 engine compatibility.
- The staging CLI pins the database host, port, name, CA SHA-256, and strict TLS parameters. Use the external DNS hostname/port 5432 for this implementation. Render external connections use provider-managed TLS; Render's internal Postgres certificate is self-signed and does not support CA verification, so it does not satisfy this repo's CA-pinned staging CLI.
- Restrict external DB ingress to Render API outbound ranges and, only for approved maintenance, the operator's temporary public IP. Never allow `0.0.0.0/0`.
- Before migrations, read-only checks should establish `current_database()` = `peoplepilot_staging`, the unique staging role, TLS active in `pg_stat_ssl`, and no application tables. Confirm resource identity independently; an empty schema alone does not prove isolation. No such checks were run.

Official details: [Render Postgres connection](https://render.com/docs/postgresql-creating-connecting), [Render Postgres version support](https://render.com/docs/postgresql-upgrading), [Prisma supported DBs](https://docs.prisma.io/docs/orm/reference/supported-databases), and [Prisma 6 PostgreSQL TLS options](https://www.prisma.io/docs/orm/v6/overview/databases/postgresql).

### CA acquisition and TLS preflight (future, not executed)

1. After DB creation, record the Render external FQDN and port from its Connect/Info view without copying the URL into logs or tickets.
2. Inspect the served certificate chain with that FQDN/SNI. Obtain the trust root through the public CA's official repository after validating the chain/issuer. Render does not issue a per-database private CA. Never trust a downloaded leaf or arbitrary certificate solely because it came from a server.
3. Verify the trust root's SHA-256 fingerprint through the CA's official channel. Hash the exact CA PEM bytes and record the digest as `STAGING_DATABASE_CA_SHA256`. Keep the PEM and digest in controlled config, not source.
4. From an approved operator machine, verify TLS chain and hostname before DB login using PostgreSQL STARTTLS:

   ```powershell
   openssl s_client -starttls postgres -connect "$($env:STAGING_DATABASE_HOST):5432" -servername "$env:STAGING_DATABASE_HOST" -verify_hostname "$env:STAGING_DATABASE_HOST" -verify_return_error -CAfile .\render-postgres-root-ca.pem
   ```

   Require `Verify return code: 0 (ok)`. Stop if chain, hostname, root fingerprint or TLS mode cannot be verified. Do not loosen TLS checks.
5. Upload the identical CA PEM to Render Secret Files as `peoplepilot-staging-root-ca.pem`. Configure `DATABASE_URL` with the external host, database name, unique staging credentials, and exactly `sslmode=require`, `sslaccept=strict`, `sslcert=/etc/secrets/peoplepilot-staging-root-ca.pem` (URL-encode reserved characters). Prisma 6 supports these parameters; its URL does not support `sslmode=verify-full`. The staging CLI independently checks pinned hostname/port/database, CA file type/validity/digest, and strict modes.
6. Set operator pins `STAGING_DATABASE_HOST`, `STAGING_DATABASE_PORT=5432`, `STAGING_DATABASE_CA_SHA256` to those verified facts. Never derive them from root `.env`; root Compose defaults to `hrm_dev`.

## 4. Environment variable inventory

All backend values belong in Render protected server configuration unless listed as transient operator-only. The API validator runs in production mode and requires explicit deployment marker, CORS and cookie policy, email configuration, private storage paths/keys, and an allowed payment mode. Do not put backend values in Vercel.

### Vercel (public or build-only)

| Name | Required | Purpose/format and scope |
|---|---|---|
| `NEXT_PUBLIC_API_BASE_URL` | Yes | Public HTTPS API origin only (no credentials/path/query/fragment); Preview staging scope. |
| `NEXT_PUBLIC_URL` | Yes for correct verification redirect | Public exact HTTPS staging frontend origin; Preview staging scope. |
| `HRM_NEXT_DIST_DIR` | Yes for Vercel output alignment | `.next`; build-only, non-secret. |
| Node/pnpm | Yes | Node 24.x in Vercel; pnpm 10.5.2 via root packageManager/Corepack. |

Never expose DB credentials, JWT/payment/email tokens, storage keys, CA, or bootstrap values using any `NEXT_PUBLIC_*` variable.

### Render API required for production-mode staging

| Name | Required/value | Purpose, format, storage |
|---|---|---|
| `NODE_ENV` | `production` | Activates production auth/cookie/validation behavior; Render config, non-secret. |
| `DEPLOYMENT_ENV` | `staging` | Explicit deployment identity; Render config, non-secret. |
| `DATABASE_URL` | Yes | PostgreSQL URL for only `peoplepilot_staging`; unique staging user; external verified host:5432; strict TLS and absolute CA file path. Render server secret. |
| `JWT_SECRET` | Yes, >=32 chars | Independent high-entropy staging signing secret; Render secret. |
| `CORS_ORIGIN` | Yes, exact HTTPS origins | Vercel staging origin(s), comma-separated; no wildcard/path/credentials. Render config, not secret. |
| `AUTH_COOKIE_SAME_SITE` | Yes: `lax`, `strict`, or `none` | Select only after domain topology review; `none` requires secure cookies. Render config. |
| `EMAIL_PROVIDER_URL` | Yes in production; HTTPS | Staging email provider/sink URL; Render config, not credential. |
| `EMAIL_PROVIDER_API_KEY` | Yes with URL | Controlled staging email API key; Render secret. |
| `DOCUMENT_STORAGE_DIR` | Yes, absolute | `/var/data/people-pilot/documents`; Render config. |
| `DOCUMENT_STORAGE_ENCRYPTION_KEY` | Yes, 64 hex chars | 32-byte AES-256-GCM key; unique staging secret. |
| `ATTENDANCE_STORAGE_DIR` | Yes, absolute | `/var/data/people-pilot/attendance`; Render config. |
| `ATTENDANCE_STORAGE_ENCRYPTION_KEY` | Yes, 64 hex chars | Distinct 32-byte AES-256-GCM key; unique staging secret. |
| `PAYMENT_PROVIDER_MODE` | Yes: `disabled` initially | `payu` only after sandbox approval; `sandbox` is rejected in production mode. Render config. |
| `PORT` | Render supplies | Runtime port; do not hardcode. |
| `API_HOST` | Set `0.0.0.0` | External service binding; Render config. |
| `NODE_VERSION` | `24.22.1` per current Render docs | Pin runtime; reconcile with CI `24.22.0` first. |

### Optional or conditional API variables

| Name | Required/format | Purpose and placement |
|---|---|---|
| `PAYU_ENV` | `test` when staging PayU enabled | Sandbox mode selector; Render config, not secret. |
| `PAYU_MERCHANT_KEY`, `PAYU_MERCHANT_SALT` | Conditional | PayU test credentials only; Render secrets. Never use production credentials. |
| `PAYU_SUCCESS_URL`, `PAYU_FAILURE_URL` | Conditional HTTPS URLs | PayU callback endpoints; Render config. |
| `PUBLIC_APP_URL` | Conditional; HTTPS in production | Frontend callback/email/redirect URL; required in PayU mode. Render config. |
| `PAYU_PAYMENT_URL`, `PAYU_VERIFY_PAYMENT_URL`, `PAYU_WEBHOOK_URL` | Optional URLs | Override provider test endpoints if approved; Render config. |
| `PAYMENT_WEBHOOK_SECRET` | Optional validator; >=32 chars when set | Generic HMAC payment webhook; Render secret. Not PayU salt. |
| `ORDER_ACCESS_SECRET` | Optional; >=32 chars | Checkout/order token signing; otherwise falls back to JWT secret. Prefer separate Render secret. |
| `PROVISIONING_SERVICE_TOKEN` | Optional; >=32 chars when route enabled | Bearer gate for provisioning API; Render secret; never frontend. |
| `LOG_LEVEL` | Optional, default `info` | Logger level; Render config. |
| `OUTBOX_POLL_INTERVAL_MS` | Optional integer 500–60000, default 3000 | Outbox polling interval; Render config. |
| `PAYMENT_GRACE_PERIOD_DAYS` | Optional integer 0–30, default 7 | Billing lifecycle; Render config. |
| `DOCUMENT_MAX_FILE_SIZE_MB` | Optional integer 1–50, default 5 | Document limit; Render config. Multer hard cap 50 MB. |
| `API_PORT` | Optional fallback default 4000 | Render `PORT` takes precedence; normally omit. |
| `SUPPORT_EMAIL` | Optional email string | Support contact used in commerce email; Render config. |
| `DEMO_MODE_ENABLED`, `DEMO_MODE_ALLOW_PRODUCTION` | Keep unset/false | Never enable demo login for production-like staging absent explicit owner decision; Render config. |

Do not set `ALLOW_PEOPLE_PILOT_DEMO_SEED` on Render; local demo seeds are not the staging path.

### Transient operator-only staging CLI values

These are not Vercel or long-running API variables. Use a protected operator session/approved one-off job, only after provisioning approval; remove sensitive values after use.

| Name | Requirement |
|---|---|
| `STAGING_DATABASE_HOST`, `STAGING_DATABASE_PORT` | Exact confirmed external FQDN and port (5432); pin to the new resource. |
| `STAGING_DATABASE_CA_SHA256` | 64-hex digest of exact verified PEM bytes. Integrity pin, not a credential. |
| `DATABASE_URL` | Same staging-only URL and strict TLS configuration; no other target. |
| `STAGING_ADMIN_EMAIL` | Authorized first platform admin identifier. |
| `STAGING_ADMIN_PASSWORD` | Owner-supplied 16–1024 character password; sensitive. Never in shell history/logs. |
| `STAGING_ADMIN_BOOTSTRAP_SECRET` | One-time secret with >=32 random bytes; sensitive and consumed/removed by CLI. |
| `STAGING_ADMIN_BOOTSTRAP_SECRET_SHA256` | 64-hex expected digest configured before command; protect as operator config. |
| `STAGING_DEMO_PROVISIONING_ENABLED` | Exact `YES` only for explicitly approved demo provisioning. |

Staging CLI also requires `NODE_ENV=production` and `DEPLOYMENT_ENV=staging`. The demo command writes protected credentials locally; do not execute during infrastructure setup.

## 5. Private persistent storage

- `DocumentStorage` encrypts documents with AES-256-GCM under `DOCUMENT_STORAGE_DIR`; requires a 64-hex key in production. It validates PDF/JPEG/PNG signatures; configurable limit defaults to 5 MB, range 1–50 MB. Multer hard limit: 50 MB.
- `AttendanceEvidenceStorage` uses `ATTENDANCE_STORAGE_DIR`, requires its separate 64-hex key in production, encrypts new evidence with AES-256-GCM, validates JPEG/PNG/WebP, and limits images to 5 MB.
- Both create private directories requesting mode `0700` and files mode `0600`. Verify actual service UID, mounted path and permissions at runtime; do not assume filesystem honors mode requests.
- Attach the single API disk at `/var/data`; ensure both configured paths remain below it. No object-storage adapter exists. Do not use ephemeral paths or scale beyond one API instance.
- Back up ciphertext plus matching DB records and keep keys separately in protected escrow. Losing/replacing keys makes ciphertext unreadable; key rotation needs a separately designed re-encryption process.
- Render docs say only data below mount path persists, and persistent disk use has deployment/scale limitations. Confirm capacity from staging upload estimates; prior 5 GB suggestion is not measured.

## 6. Backup and restore plan (recommendation only)

### Targets and frequency

Owner must approve RPO, RTO, retention, backup access, key escrow, and costs. Proposed baseline for staging: daily coordinated recovery point, RPO <=24 hours, RTO <=1 business day, 30-day independent retention, quarterly restore drill. These are targets, not current guarantees.

1. **Database:** choose a managed plan with PITR and confirm actual plan/window/cost. Render currently documents 3-day PITR for Hobby and 7-day for Pro+; use provider PITR for rapid recovery and a separately retained logical export for longer retention/portability. Use owner-controlled encrypted backup destination.
2. **Files:** Render documents provider-encrypted persistent disks and automatic daily snapshots retained seven days. Treat this only as short-window recovery. Create an independent encrypted daily copy of both upload directories in a separate restricted account/project.
3. **Coordinated capture:** pause writes in an approved maintenance window, export DB logically and copy both directories, record matching UTC time/checksums, then resume. DB metadata points to files, so uncoordinated restores can produce missing/orphan files. Exclude secrets, logs, env files, staging credentials and temp files.
4. **Retention:** recommend daily recovery points for 30 days plus weekly for 12 weeks, with owner-approved cost and deletion controls. Native provider snapshot windows do not provide this full retention.
5. **Keys:** encrypt independent backups with an owner-controlled key-management system. Escrow document/attendance keys separately under dual control; test access. Never include plaintext keys in archive, ticket, or report.

### Restore runbook

1. Declare incident, freeze writes/deploys, record requested UTC recovery point and approvers. Preserve current DB/disk.
2. Use PITR to create a **new recovery DB**, or restore an approved logical export into a new empty DB. Do not restore over `hrm_dev`, production, or the only current staging DB.
3. Restore files to a separate recovery disk/service. A Render disk snapshot restore overwrites the disk and loses post-snapshot changes; never use it on the only active copy without a verified copy and explicit approval.
4. Retrieve matching encryption keys through dual control. Verify checksums and representative decrypt/read operations without logging file contents or keys.
5. In the isolated recovery environment, run schema validation/status, check expected table/index presence and DB/file-reference consistency, test `/health` and `/health/readiness`, and perform approved role/tenant/file smoke tests.
6. Record snapshot/export IDs and times, checksum, key version identifiers (not key material), command exit codes, operator, integrity checks and elapsed restore time. Cut over only with owner approval and tested rollback path.

Render references: [Postgres Recovery and Backups](https://render.com/docs/postgresql-backups), [Persistent Disks and snapshots](https://render.com/docs/disks). Recheck current plan windows at setup. No backup or restore was performed.

### Operational footprint and cost dependencies

| Dependency | Planned staging footprint | Cost/operational note |
|---|---|---|
| Vercel | One separate staging frontend project with Preview deployments and a stable HTTPS domain | Plan eligibility and current commercial-use pricing must be confirmed by the owner; no quote was checked. |
| Render API | One Node Web Service, pinned Node 24, one instance | Compute size is not established by load tests; select the smallest plan that passes build/runtime and smoke tests, then monitor memory/CPU. |
| Render Postgres | One new isolated DB, PostgreSQL 17, external TLS + inbound allowlist | Choose a paid/PITR-capable plan only after confirming current plan recovery window and pricing. Storage/connection sizing is unknown until staging usage is measured. |
| Render disk | One private persistent disk at `/var/data`; 5 GB is only the earlier planning placeholder | Persistent disk is a paid dependency and increases deployment downtime constraints. Confirm capacity and current per-GB price. |
| Email | Staging provider or controlled sink + API key | Provider account, deliverability/sink controls and usage cost are owner-managed; email delivery has not been verified. |
| Backups | Independent encrypted backup destination for DB exports and both file directories; separate key escrow | Storage, retention, egress, encryption/KMS and restore-test costs are unknown pending provider/owner selection. |
| Domain/TLS | HTTPS frontend and API origins, preferably same-site subdomains | Domain registration, DNS, and certificate behavior/cost depend on owner/provider configuration. |

No total estimate is reliable until the workspace plans, region, Postgres compute/storage, disk capacity, egress and retention are chosen in the provider dashboards. Do not use previous guide list-price estimates as a current quote.

## 7. Manual verification and approval checklist

- [ ] Owner approves provider accounts, region, expected costs, retention, and who may access test data.
- [ ] Resolve Phase 1 credential/log owner actions; credential activity was not established in the prior report.
- [ ] Obtain successful Linux/hosted build evidence for the reviewed release revision; Phase 2 says web Linux build remains outstanding.
- [ ] Review/release the current extensive uncommitted worktree; providers only deploy the approved Git revision.
- [ ] Owner approves new isolated DB, API disk, and paid resources (none created here).
- [ ] Record resource ID/region/FQDN/name/version/unique role; verify empty state and no imported customer data.
- [ ] Verify CA chain, hostname, official fingerprint, SHA-256 pin and Prisma strict TLS config.
- [ ] Align CI Node `24.22.0` with Render `24.22.1`; choose one exact Node 24 patch for CI/Render, Vercel 24.x, pnpm 10.5.2.
- [ ] Provision all staging secrets only in protected provider/operator stores; confirm no backend secrets in Vercel.
- [ ] Confirm Vercel Preview domain, protected access, exact CORS and cookie behavior.
- [ ] Confirm Render one-instance topology, disk path, service-user ownership, size and encrypted backups.
- [ ] Owner approves RPO/RTO, retention and a restore test into separate recovery resources.
- [ ] Only after separate approval, execute migration/bootstrap/demo runbooks; this document does not authorize those actions.

## 8. Remaining blockers and non-actions

- No account login, resource, database, secret value, disk, deployment, migration, bootstrap, seed, provisioning, backup, restore, or DB status command was used.
- No environment file or source/configuration file was changed. No secrets were generated, printed, stored or rotated.
- Provider region/cost/plan/PITR availability and account policies require manual owner verification. CA chain/digest can only be verified after the new DB exists.
- `.env.example` omits required `JWT_SECRET`; `.env.production.example` omits `AUTH_COOKIE_SAME_SITE`, `ATTENDANCE_STORAGE_DIR`, and `ATTENDANCE_STORAGE_ENCRYPTION_KEY`. Do not treat these templates as complete without separately reviewed edits.
- CI Node `24.22.0` conflicts with Render guide's `24.22.1`. Reconcile before release.
- The current Git worktree is extensively uncommitted; no provider can deploy those local changes until reviewed and released through normal change control.
- Web Linux build remains unverified; Phase 1 credential/log owner actions remain open. Staging is not ready for provisioning until these release/safety gates, cost and backup approvals, TLS and target verification are complete.

**Prepared status:** provider setup steps, actual variable names, private storage requirements and backup/restore plan are documented. **Wait for explicit owner approval before provisioning any infrastructure.**
