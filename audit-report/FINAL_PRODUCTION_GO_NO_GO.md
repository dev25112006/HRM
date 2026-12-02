# Final Production Go / No-Go

**Assessment date:** 2026-11-19  
**Branch inspected:** `staging`  
**Overall decision: NO-GO — Production deployment is not approved.**

## 1. Executive summary

Workstreams A–G, current source/configuration, deployment documentation, Git state and fresh checks were reviewed. Production release readiness is not demonstrated:

- The current API build fails during Prisma Client generation on a Windows DLL rename (`EPERM`) even with host permissions; Nest compilation is not reached.
- A Next build completed only with host permissions and an isolated output directory, and loaded local `.env.local`. It is not evidence of a production-configured Vercel artifact. Sandbox build failed to spawn a worker (`EPERM`); hosted CI for a reviewed release revision is absent.
- No isolated migration replay, backup/restore drill, two-tenant database verification, browser workflow verification or real email/PayU sandbox check was performed. `hrm_dev` and production were not connected.
- Documents and attendance evidence use local filesystem storage; no shared object-storage adapter exists. Render persistent disks are single-instance and prevent zero-downtime deploys, conflicting with horizontal scale.
- Authentication throttles are process-local; no shared limiter or proxy trust policy is configured. Invitation email, recurring renewal and refunds are not implemented.
- The worktree is not a release artifact: branch `staging`, 60 modified paths, 53 untracked paths, 0 staged paths at final status (52 before this checklist was added). An active Prisma migration is untracked. Nothing was staged, committed, pushed or deployed.

Fresh checks passed for Prisma schema validation, API/web typechecks, API tests (40 suites / 397 tests), API/web lint, `git diff --check`, and full plus production-only dependency audits. The web package's test command is a no-op and supplies no test evidence.

## 2. Overall production decision

**NO-GO — Production deployment is not approved.** Unit tests and local build output do not clear the release blockers. Reassess only after the requirements below pass on a clean reviewed release revision.

## 3. Eight-workstream status matrix

| Workstream                     | Status                  | Confirmed work and evidence                                                                                                                                                                   | Blocked / remaining                                                                                                                                     | Currency                                            |
| ------------------------------ | ----------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------- |
| A — Build, CI, code quality    | **PARTIAL**             | Typechecks and lint pass; CI workflow statically inspected; prior host web/API build passes recorded. Fresh API build fails; web build passes only with host permissions and isolated output. | No hosted CI on the current release SHA; current API failure; lint warnings.                                                                            | Rechecked 2026-11-19; CI absent.                    |
| B — Security/authentication    | **PASS WITH FOLLOW-UP** | Auth/session hardening, refreshed permissions, HttpOnly host-only cookies, Secure/SameSite and exact production CORS validation, Origin checks, password bounds, mocked unit tests.           | Browser/proxy behavior unverified; process-local rate limits; no release security sign-off.                                                             | Code evidence current; production topology unknown. |
| C — Tenant security            | **PARTIAL**             | Tenant scope review and stale-grant fix with unit regressions.                                                                                                                                | Two-tenant DB IDOR matrix blocked; role/file/export boundaries not proven against PostgreSQL.                                                           | Unit evidence current; DB evidence absent.          |
| D — Database/storage/recovery  | **BLOCKED**             | Schema validates; migrations statically reviewed; encrypted document/attendance blob code.                                                                                                    | No isolated migration replay/status, backup/restore, durable shared storage, key rotation or joint file/DB restore. One active migration is untracked.  | Schema freshly validated; recovery blocked.         |
| E — Functional/browser testing | **BLOCKED**             | API unit suite passes.                                                                                                                                                                        | No browser, camera/geolocation, responsive, DB workflows or rendered UI verification; web test command does nothing.                                    | API suite refreshed; browser/DB absent.             |
| F — Integrations               | **PARTIAL**             | Mocked email/PayU signature, outbox, idempotency and failure tests; outbound timeouts.                                                                                                        | No real email sink or PayU sandbox; invitations, automatic renewals and refunds unavailable.                                                            | No provider accessed.                               |
| G — Performance/reliability    | **PASS WITH FOLLOW-UP** | Static review; attendance summary now aggregates in DB; focused/full API tests pass.                                                                                                          | Payroll query loop/long transaction, unbounded vendor CSV, report fan-out, process-local throttles, replica/pool/observability and load testing remain. | Fresh tests/typechecks/lint; no benchmark.          |
| H — Deployment/final readiness | **BLOCKED**             | Source-derived configuration and runbook recorded; safe checks run.                                                                                                                           | No provider project/config evidence, staging, production environment, recovery, provider test or release CI.                                            | Current repository review; accounts not accessed.   |

## 4. Verification commands and evidence

| Command                                                                                                                     | Exit | Actual result                                                                                                                                                    |
| --------------------------------------------------------------------------------------------------------------------------- | ---: | ---------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `pnpm --filter @hrm/api prisma:validate`                                                                                    |    0 | Prisma schema valid; no DB connection.                                                                                                                           |
| `pnpm --filter @hrm/api typecheck`                                                                                          |    0 | Passed.                                                                                                                                                          |
| `pnpm --filter @hrm/web typecheck`                                                                                          |    0 | Passed.                                                                                                                                                          |
| `pnpm --filter @hrm/api test -- --runInBand`                                                                                |    0 | 40 suites, 397 tests; Jest reported 134.606 seconds.                                                                                                             |
| `pnpm --filter @hrm/api test -- --runInBand src/attendance/attendance.service.spec.ts`                                      |    0 | 1 suite, 33 tests.                                                                                                                                               |
| `pnpm --filter @hrm/api lint`                                                                                               |    0 | 264 warnings, 0 errors (Workstream G verification).                                                                                                              |
| `pnpm --filter @hrm/web lint`                                                                                               |    0 | Warnings remain; `next lint` is deprecated.                                                                                                                      |
| `pnpm --filter @hrm/web test`                                                                                               |    0 | Printed `no tests yet`; no frontend tests executed.                                                                                                              |
| `pnpm --filter @hrm/api build` (sandbox)                                                                                    |    1 | Prisma DLL rename `EPERM`; Nest build not reached.                                                                                                               |
| `pnpm --filter @hrm/api build` (host-permission retry)                                                                      |    1 | Same DLL rename `EPERM`; no process stopped and no generated file deleted.                                                                                       |
| `$env:HRM_NEXT_DIST_DIR='.next-workstream-h-final-20261119'; pnpm --filter @hrm/web build` (sandbox)                        |    1 | Next worker spawn `EPERM`.                                                                                                                                       |
| `$env:HRM_NEXT_DIST_DIR='.next-workstream-h-final-approved-20261119'; pnpm --filter @hrm/web build` (host-permission retry) |    0 | Built 61 static pages, completed type/lint checks and tracing. Loaded `.env.local`; not a production environment build. Shared App Router First Load JS: 102 kB. |
| `pnpm audit --prod` (host-permission retry after proxy refusal)                                                             |    0 | No known production vulnerabilities reported.                                                                                                                    |
| `pnpm audit`                                                                                                                |    0 | No known vulnerabilities reported for current lockfile. Supersedes older counts; not a hosted CI result.                                                         |
| `git diff --check`                                                                                                          |    0 | No whitespace errors; line-ending notices for existing changes.                                                                                                  |
| `git status --short`, `git branch --show-current`                                                                           |  n/a | `staging`; 60 modified, 53 untracked, 0 staged at final status. Includes this report/checklist, untracked migration/workflow and other existing files.           |

Next modified `apps/web/tsconfig.json` and `apps/web/next-env.d.ts` to include isolated build route types. Those files were clean before the build; only those build-generated references were removed. Build output was left in the isolated directory. The user-reported `.next-development` readlink `EINVAL` was not reproduced because builds used new isolated paths to avoid overwriting existing generated output. Earlier Workstream F records an `EINVAL` under `.next-production`. This issue is not considered cleared by an isolated host build.

## 5. Critical/high blockers

1. **No exact-revision release build/CI.** Current API build reproducibly fails at Prisma generation even outside the sandbox. The isolated host web build used `.env.local`; no production-variable Vercel build or hosted CI exists. Workflow is untracked.
2. **No isolated database release rehearsal.** Tenant isolation, migration replay/order and recovery are unverified. Review the untracked `20261118170000_grant_org_admin_vendor_permissions` migration and include/exclude it deliberately.
3. **Production configuration is not evidenced.** Source requires `DATABASE_URL`, `JWT_SECRET` (32+ chars), explicit HTTPS `CORS_ORIGIN`, `AUTH_COOKIE_SAME_SITE`, email URL/key pair, both storage paths and both 64-hex encryption keys. `.env.production.example` omits several required values, including SameSite, production email and attendance storage path/key; do not deploy by copying it unchanged.
4. **File durability conflicts with scale.** Both stores use local filesystem; no object-store adapter exists. A Render persistent disk is single-instance, cannot be scaled across instances and prevents zero-downtime deploys. Choose an explicitly accepted one-instance/downtime topology or implement/test shared private object storage.
5. **Recovery not proven.** Encrypted backups, PITR policy, key escrow, retention, restore duration/RTO and consistent DB/file restore are unconfigured/unverified.
6. **Shared rate limiting absent.** Auth throttles are process-local, restart-reset and unshared across replicas. Configure edge limits and a shared limiter before horizontal public deployment. No `trust proxy` configuration was found; validate client-IP handling through the selected proxy chain.

## 6. Current Git and environment-file review

The root `.env` and `apps/web/.env.local` are ignored by Git; `.env.example` and `.env.production.example` are tracked templates. No live environment values were printed or copied into this report. The current status contains no separately named live `.env` path. This was a path/status review, not a complete secret-scanner result. An earlier release report flagged historical token/password-like matches in log artifacts for owner review; inspect those files with a secret-safe scanner before publishing the release artifact and rotate any confirmed exposed credential. Do not paste raw matches into logs or this report. All existing modified/untracked files were preserved; no staging, commit, push, reset, or cleanup was done.

## 7. Remaining risks

- Payroll reads salary assignment, attendance and unpaid leave per employee inside a period-locked transaction. Vendor CSV export loads all matching rows and builds the full CSV in memory. Report endpoints fan out many aggregates. No workload measurements exist.
- No documented Prisma pool/timeouts or deployment-wide connection budget. Validate Prisma with the selected provider pooler, calculate maximum connections across API replicas/workers/jobs, and bound pools.
- Commerce outbox polling starts in every API process; verify atomic claim/idempotency under concurrency before adding replicas.
- No request/DB metrics, pool saturation alerts, queue-lag alarms or wired error-monitoring SDK were found. `DEPLOYMENT_GUIDE.md` mentions `SENTRY_DSN`, but source does not use it.
- Invitation email, automatic recurring renewal and refunds are unavailable. Do not promise these workflows based on credentials alone.
- The successful Next build loaded `.env.local`; Vercel Production and Preview must use their own `NEXT_PUBLIC_API_BASE_URL` and `NEXT_PUBLIC_URL` and build anew.

## 8. Production environment configuration

Configure only in encrypted provider environment/secret stores; do not commit or expose values.

### Vercel frontend

Required source-derived variables:

- `NEXT_PUBLIC_API_BASE_URL` — public HTTPS API origin.
- `NEXT_PUBLIC_URL` — public HTTPS frontend origin.

Use distinct Preview/Production values. These are public browser configuration, not secrets. Set project root to `apps/web` and verify workspace/root-lockfile resolution. Vercel applies environment changes to new deployments. See [Vercel monorepos](https://vercel.com/docs/monorepos), [build settings](https://vercel.com/docs/builds/configure-a-build), and [environment variables](https://vercel.com/docs/environment-variables).

### Render API

Suggested monorepo settings, to validate in staging:

- Build: `pnpm install --frozen-lockfile && pnpm --filter @hrm/shared build && pnpm --filter @hrm/api build`
- Start: `pnpm --filter @hrm/api start:prod`
- Health path: `/health/readiness` (DB/schema-dependent, 503 until ready); monitor `/health` for process liveness.
- Pin Node `24.22.1` and pnpm `10.5.2` to match `.node-version` and CI. Root engine range requires Node `>=24.22.1 <25`.

Mandatory API production values from `apps/api/src/config/env.validation.ts`:

- `NODE_ENV=production`; `PORT` from Render; `API_HOST=0.0.0.0` (default).
- `DATABASE_URL` to managed PostgreSQL with provider-documented TLS. Prefer private same-region networking. Use pooled runtime URL only after testing Prisma transaction semantics; use a direct connection for one-off migrations if required.
- `JWT_SECRET` (minimum 32 characters), stable across deploys; rotation invalidates sessions and must be planned.
- `CORS_ORIGIN` exact HTTPS frontend origins, comma-separated, without wildcard/path.
- `AUTH_COOKIE_SAME_SITE` explicitly set. `lax` fits `app.<owned-domain>` plus `api.<owned-domain>` same-site custom domains. Cookies are HttpOnly, Secure in production and host-only; code sets no `Domain`. `none` requires Secure and may be blocked by cross-site browser policies.
- `EMAIL_PROVIDER_URL` and `EMAIL_PROVIDER_API_KEY` (both required in production). Relay receives JSON `{to,subject,text,html?}` with Bearer authorization and 10-second timeout.
- `DOCUMENT_STORAGE_DIR` and `ATTENDANCE_STORAGE_DIR` — absolute private durable paths.
- `DOCUMENT_STORAGE_ENCRYPTION_KEY` and `ATTENDANCE_STORAGE_ENCRYPTION_KEY` — separate 32-byte keys represented by 64 hex chars. Keep versioned escrow outside the API, retain keys for backup retention and document rotation.

Optional/feature-specific: `PUBLIC_APP_URL` (set to the frontend HTTPS origin for commerce and generated URLs; required when PayU is enabled), `LOG_LEVEL`, `OUTBOX_POLL_INTERVAL_MS`, `DOCUMENT_MAX_FILE_SIZE_MB`, `PAYMENT_GRACE_PERIOD_DAYS`, and `ORDER_ACCESS_SECRET` (otherwise falls back to JWT secret). Keep `DEMO_MODE_ENABLED=false` and `DEMO_MODE_ALLOW_PRODUCTION=false`.

Keep `PAYMENT_PROVIDER_MODE=disabled` until sandbox sign-off. If enabling PayU sandbox, source requires `PAYMENT_PROVIDER_MODE=payu`, `PAYU_ENV=test`, `PAYU_MERCHANT_KEY`, `PAYU_MERCHANT_SALT`, `PAYU_SUCCESS_URL`, `PAYU_FAILURE_URL`, and `PUBLIC_APP_URL`. Optional endpoint overrides are restricted to official host/path. `PAYMENT_WEBHOOK_SECRET` applies to the generic signed webhook. Production PayU needs approved merchant onboarding and a new explicit release decision. Recurring renewals/refunds are not implemented.

### Managed PostgreSQL

Choose owner-approved plan/region, TLS, storage/connection limits, private networking and maintenance window. Enable managed encrypted backups/PITR plus a separate encrypted logical backup to a private versioned bucket/account. Workstream D recommends 35 daily and 12 monthly copies and at least 7-day WAL/PITR where the selected plan supports it; approve actual RPO/RTO and alerting. Render currently documents plan-dependent PITR (3 days Hobby; 7 days Pro+). Restore only into a new isolated database and verify migration state, readiness, control totals and file retrieval. References: [Render recovery/backups](https://render.com/docs/postgresql-backups), [pooling](https://render.com/docs/postgresql-connection-pooling), [connection strings](https://render.com/docs/postgresql-creating-connecting).

### Private files, domains and integrations

- Current app storage is local disk, encrypted at the application layer when keys are configured. It has no S3/object-store implementation. If choosing Render disks, accept one API instance and downtime; Render says disks are single-instance and prevent zero-downtime deploys. For scale, implement/test shared private object storage first. [Render disk constraints](https://render.com/docs/disks).
- Keep buckets private; require TLS, server-side encryption, least-privilege identity, versioning/lifecycle, key escrow, and joint DB/blob restore tests.
- Use owner-controlled HTTPS custom domains. Verify DNS, TLS, CORS, cookies, SameSite and OriginGuard in supported browsers. Do not use wildcard CORS.
- Configure edge rate limits for auth paths. Implement shared limiter before replicas; set proxy trust only after measuring the trusted-hop chain.
- Email relay is mandatory at production startup, but invitation delivery remains unimplemented. Verify password reset and notices against a controlled recipient.
- No real PayU call was made. Keep payment disabled until hosted checkout, callback/verification, signature/replay/idempotency, failed payment and provisioning pass sandbox tests.

## 9. Deployment and migration procedure

1. Review all dirty paths and the active migration; make a clean release revision through normal review.
2. Require exact-SHA Linux CI: shared build, Prisma generation/validation, API/web build, types, lints, API tests, dependency audit and correct Prisma target.
3. Provision Preview/staging Vercel/Render and a new disposable PostgreSQL DB; never use `hrm_dev`.
4. Apply `pnpm --filter @hrm/api prisma:migrate:deploy` only to disposable staging; verify `prisma:migrate:status`, readiness and workflows.
5. Complete tenant/browser/provider/performance checks and encrypted backup plus restore drill, including files and key recovery.
6. Configure production secrets, durable files, monitoring and restore policy; approve launch window/RPO/RTO and rollback authority.
7. Only after renewed GO, take/verify backup and run migration once from a controlled migration job before API deployment. Do not migrate at API startup.

No staging or production deployment was performed by this audit.

## 10. Monitoring, smoke tests and rollback

Before launch configure real error tracking (the guide's `SENTRY_DSN` is not wired in source), logs, uptime checks, and alerts for 5xx/latency, readiness, DB connections, outbox lag/retries, email/payment errors, storage capacity and backup failures. Assign on-call, incident/security response, restore and deployment owners. Render supports HTTP health checks and graceful shutdown; validate Nest drain behavior against host shutdown timing. See [Render health checks](https://render.com/docs/health-checks) and [deploy/shutdown](https://render.com/docs/deploys).

Post-deploy: check `/health`, `/health/readiness`, login/refresh/logout cookie behavior, a tenant-scoped read and denied cross-tenant sentinel, private upload/readback, controlled email, payment only if approved, DB/pool/outbox dashboards and latest backup status. Do not use destructive payroll/payment actions as smoke tests.

Rollback: stop promotion and route back to the previous app revision. Do not reverse SQL ad hoc. For incompatible data/schema changes restore to a new DB from verified backup/PITR, validate data and files, and switch only with owner approval. Disable payment initiation if callback/reconciliation is uncertain; preserve deploy IDs, logs, migration state and backup checksums.

## 11. Required owner actions before launch

1. Resolve API build on intended Linux release image and produce green exact-commit hosted CI.
2. Review the untracked migration/workflow and reduce worktree to a reviewed release commit.
3. Choose single-instance disk/downtime or implement shared object storage; configure backups and key escrow.
4. Provision all mandatory API/Vercel values; reconcile `.env.production.example` to source validation.
5. Choose DB TLS/pool topology, connection budget, PITR and external backup retention.
6. Provide isolated staging DB, preview apps, email sink and PayU sandbox.
7. Complete two-tenant DB security, browser flows, migration/restore, providers and synthetic performance verification.
8. Implement shared rate limits; verify proxy trust, outbox concurrency, monitoring/error alerting.
9. Approve RPO/RTO, retention, launch window, rollback and on-call owners; resubmit for go/no-go review.

No production accounts/services were accessed. No migration, seed, production deployment, stage, commit or push was performed.
