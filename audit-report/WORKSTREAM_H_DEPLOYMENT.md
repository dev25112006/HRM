# Workstream H: Deployment and Final Release Readiness

Date: 2026-11-19  
Scope: report reconciliation, source/configuration inspection, secret-safe environment inventory, and staging runbook preparation. No deploy, provider-dashboard change, production service call, migration, staging test, commit, or push was performed.

## Decision

**NO GO.** The deployment architecture is described but is not configured or verified in Vercel/Render. Critical runtime configuration, durable storage, backup/restore evidence, migration rollback, isolated staging, and release CI evidence are missing. The current worktree is also dirty and contains an untracked active migration; no reproducible release commit was available to validate. See [`FINAL_PRODUCTION_GO_NO_GO.md`](FINAL_PRODUCTION_GO_NO_GO.md) for the consolidated release decision.

## Reports reviewed

- `WORKSTREAM_A_BUILD_CI.md`
- `WORKSTREAM_B_SECURITY.md`
- `WORKSTREAM_C_TENANT_SECURITY.md`
- `WORKSTREAM_D_DATABASE_STORAGE.md`
- `WORKSTREAM_E_FUNCTIONAL_TESTING.md`
- `WORKSTREAM_F_INTEGRATIONS.md`
- `WORKSTREAM_G_PERFORMANCE.md` — **missing**. The related `PERFORMANCE_REPORT.md` was reviewed; it reports no load/query-plan measurement and identifies an uncapped Platform Admin organizations `limit` risk.
- `DEPLOYMENT_GUIDE.md`
- `FINAL_RELEASE_CANDIDATE_REPORT.md`

The 2026-11-18 final release report remains historically useful, but is superseded by the newer Workstream F checks for local builds and integration status. Workstream A records successful builds using approved host execution; Workstream F's later sandboxed API build failed during Prisma DLL rename (`EPERM`) and web builds failed on stale output (`EINVAL`) and isolated worker creation (`EPERM`). These environment-specific results are not evidence that a deployed build currently passes. Require a clean hosted Linux CI result on the exact release revision.

## Platform verification

### Vercel frontend

| Requirement | Finding |
|---|---|
| Project and deployment | **NOT VERIFIED.** No `vercel.json`, linked project configuration, dashboard access, project ID, or deployment URL is present. The guide's `vercel --prod` is a generic instruction, not evidence of a configured or safe production deployment. |
| Monorepo root/build | The app is `apps/web`; it depends on workspace package `@hrm/shared`. Configure the Vercel project for Next.js with Root Directory `apps/web`, enable source files outside that root for workspace dependencies, and ensure dependency installation resolves the repository `pnpm-lock.yaml`/workspace. Use a build command that builds shared first and web second, e.g. `pnpm --filter @hrm/shared build && pnpm --filter @hrm/web build`. Confirm this exact configuration with a Vercel Preview build before considering production. Vercel documents that monorepo source outside the root requires the corresponding setting ([Vercel monorepos](https://vercel.com/docs/monorepos), [build configuration](https://vercel.com/docs/builds/configure-a-build)). |
| Build output | `apps/web/next.config.ts` sets a custom `distDir` (`.next-production` outside development, overridable with `HRM_NEXT_DIST_DIR`). Vercel must recognize the Next.js output; retain the framework's default output-directory detection and verify deployment artifacts in a Preview build. No output directory was overridden in provider configuration because none is accessible. |
| API URL | `NEXT_PUBLIC_API_BASE_URL` is present in local/example files only as a local or placeholder configuration. Its production Vercel value is unknown. Set the actual HTTPS Render API origin before building; `NEXT_PUBLIC_*` values are compiled into client bundles and require a rebuild when changed. Do not use a localhost URL in Preview/Production. |
| Authentication topology | Actual Vercel and API domains are unknown. The API has host-only cookies; production must explicitly select `AUTH_COOKIE_SAME_SITE`. Choose actual HTTPS domains first. Same-site sibling custom domains are the documented preferred arrangement; separate Vercel/Render defaults can be cross-site and may encounter browser third-party-cookie blocking. Verify login/refresh/logout in supported browsers on Preview before release. |
| Headers/observability | Source config has security headers, but deployed response headers, Content Security Policy compatibility, TLS, Web Vitals, and error reporting were not verified. `DEPLOYMENT_GUIDE.md` mentions Sentry but the inspected source/config search found no implemented Sentry integration or `SENTRY_DSN` validation. |

### Render API and PostgreSQL

| Requirement | Finding |
|---|---|
| Service configuration | **NOT VERIFIED.** No `render.yaml`, Dockerfile, dashboard credentials, service record, region, instance plan, health-check setting, or deployed API URL is available. The app listens on `PORT` (falls back to `API_PORT`) and `API_HOST`; Render must supply the runtime port and start the API from the workspace package. |
| Suggested API configuration | From the repository root: build command `corepack enable && pnpm install --frozen-lockfile && pnpm --filter @hrm/shared build && pnpm --filter @hrm/api build`; start command `pnpm --filter @hrm/api start:prod`; health-check path `/health/readiness`. These commands are proposed configuration, not a deployment test. Confirm the Render root directory is the repository root so pnpm can resolve the workspace lockfile and package filters. Render supports explicit build/start and pre-deploy commands ([Render deploys](https://render.com/docs/deploys)). |
| Node/Prisma runtime | Root `engines.node` is unbounded (`>=20.0.0`); no `.node-version`/`.nvmrc` exists. CI pins Node `24.22.0`, while Render's current default is `24.22.1` and changes with service creation date/config. Pin one supported exact Node 24 patch in Render and align CI. Prisma Client 6.19.3 uses the default generated query engine; schema has no explicit `binaryTargets`. CI expects `debian-openssl-3.0.x`, but no hosted workflow run or Render runtime target has been verified. Build/generate Prisma on the same Linux/OpenSSL family as Render and verify the target plus `GET /health/readiness` in staging. Prisma documents OS/OpenSSL-specific engines ([Prisma deployment targets](https://docs.prisma.io/docs/orm/v6/prisma-client/deployment/deploy-to-a-different-os)); Render's version pin mechanisms are documented [here](https://render.com/docs/node-version). |
| PostgreSQL | The only checked-in database service is local Docker Compose (`postgres:16-alpine`); production Render PostgreSQL and its plan/region/connection budget are unknown. Set `DATABASE_URL` in Render secret/environment settings using the same-region internal Render URL where possible; verify TLS policy and Prisma connection pooling against the selected plan. Render documents internal/external connection rules and `sslmode=require` for TLS where required ([Render Postgres connections](https://render.com/docs/postgresql-creating-connecting)). Neither the local `hrm_dev` URL nor any production URL was connected to in this workstream. |
| Health/readiness | `/health` and `/health/readiness` exist. Readiness checks PostgreSQL connectivity and commerce/subscription schema readiness and returns 503 when not ready. There is no evidence of a configured Render health check. Configure `/health/readiness` only after migrations and the database target are correct; separately monitor liveness, availability, latency, error rate, database saturation, and outbox/dead-letter failures. |
| Runtime logs | API uses Nest logger/`LOG_LEVEL`; no connected aggregation, alert rules, Sentry provider, on-call destination, retention policy, or deployed log review is evidenced. Historical `api-live.log` contains unresolved short token/password-like patterns per the RC report; an owner must inspect a sanitized copy and rotate only if genuine secrets are confirmed. Do not upload raw logs. |

## Environment and secret validation

Variable names were inspected without emitting values. The repository root `.env` is local (`DATABASE_URL` classified as localhost and frontend API URL as local HTTP); `apps/api/.env` is absent. `apps/web/.env.local` only defines the API base URL variable. Provider dashboard/runtime environment was not accessible, so no production value is claimed.

`apps/api/src/config/env.validation.ts` requires `DATABASE_URL`, a 32+ character `JWT_SECRET`, exact HTTPS `CORS_ORIGIN` origins in production, explicit `AUTH_COOKIE_SAME_SITE`, absolute document and attendance storage paths, both storage encryption keys, paired email relay settings, and HTTPS production URLs. `PAYU_ENV=production` is rejected outside `NODE_ENV=production`; PayU merchant credentials/callbacks are required when `PAYMENT_PROVIDER_MODE=payu`.

**Confirmed template defect:** `.env.production.example` omits `AUTH_COOKIE_SAME_SITE`, `ATTENDANCE_STORAGE_DIR`, and `ATTENDANCE_STORAGE_ENCRYPTION_KEY`, despite runtime validation requiring all three. Production template values for database/JWT/email/provider settings are placeholders or blank, not deployment credentials. The example therefore is not a valid production configuration. Add the missing variable names with non-secret placeholders and document the exact cookie/storage requirements; deployment owner must supply actual values in secret/config settings.

Configuration required after the deployment owner selects real domains and infrastructure:

- Render API secrets/settings: `NODE_ENV=production`, exact Render `PORT` handling, `API_HOST`, `DATABASE_URL`, unique `JWT_SECRET`, `CORS_ORIGIN` (exact Vercel HTTPS origin(s)), `AUTH_COOKIE_SAME_SITE`, `PUBLIC_APP_URL`, both private storage directories and both encryption keys, paired email relay URL/key, and secure `ORDER_ACCESS_SECRET`/`PAYMENT_WEBHOOK_SECRET` as applicable. Do not copy dev `.env` values.
- Vercel Preview/Production build variable: actual HTTPS `NEXT_PUBLIC_API_BASE_URL` for the corresponding API environment. Configure environment scopes separately; never place API secrets in Vercel client-visible variables.
- Keep payment mode disabled/sandbox until a controlled sandbox flow is explicitly approved and verified. No production merchant credential, domain, or payment setting is specified here.
- `PAYMENT_WEBHOOK_SECRET` must be present if the generic signed webhook endpoint is enabled; PayU-specific callback signatures use merchant salt. `ORDER_ACCESS_SECRET` is required for private order access and is optional in current schema validation, so decide and validate the intended production mode before launch.

## Storage, backups, migrations, and rollback

- Both document and attendance evidence use local filesystem directories. Render's ordinary filesystem is ephemeral; durable files require a mounted persistent disk or an implemented private object store. No object-store adapter exists. Render persistent disks are single-instance and unavailable during build/pre-deploy; attaching one disables zero-downtime deploys. That conflicts with horizontal scaling and must be accepted explicitly or resolved with durable shared object storage ([Render disk behavior](https://render.com/docs/disks)).
- The deployment guide's environment checklist only mentions `DOCUMENT_STORAGE_DIR`; production validation also requires `ATTENDANCE_STORAGE_DIR`. Mount/configure both paths and encryption keys. Existing legacy plaintext attendance files remain readable; Workstream D requires re-encryption/re-upload before claiming all historical evidence encrypted.
- No provider backup schedule, encrypted off-account logical backup, alert destination, verified artifact, key escrow, or restore drill exists. Render managed Postgres PITR is plan-dependent (current docs: 3 days on Hobby, 7 days on Pro+; none on Free) and alone does not meet the repository's 35 daily / 12 monthly retention recommendation ([Render Postgres recovery](https://render.com/docs/postgresql-backups)). Configure independent encrypted backups and prove restore into a new disposable database plus file/object recovery before release.
- There are 19 active migration folders; schema consistency/replay against a database was not verified. The current worktree contains an **untracked active migration** `20261118170000_grant_org_admin_vendor_permissions`; it must be included in the reviewed release artifact if it is part of the intended schema change. No database history query or migration ran here.
- The guide correctly says migrations precede API startup, but no tested rollback strategy exists. Stage migration replay/upgrade from a representative prior schema, test old/new app compatibility, and define an owner-approved recovery plan. Prefer backward-compatible expand/contract migrations. For irreversible/data-changing failure, restore a provider snapshot/PITR into a new database, validate it, then switch the service connection; do not run a destructive “down” script or restore over production as a rollback. Render pre-deploy migration commands are paid-plan-dependent and run separately from the API instance; verify this feature/plan before configuring it.
- Private filesystem and database backups must be coordinated so document/evidence references and blobs restore together. Restore evidence is **BLOCKED**, not passed.

## CI and release artifact

- `.github/workflows/ci.yml` is configured for push/PR to `staging`, Ubuntu 24.04, Node `24.22.0`, pnpm `10.5.2`, Prisma generation/target check, builds, typechecks, lint and serial API unit tests. It has no production secrets or live database service. No GitHub-hosted run of the current uncommitted worktree was performed or evidenced; the CI workflow static parse is not a CI pass.
- Workstream A reports an approved-host API build pass and isolated web build pass; later Workstream F sandbox runs failed during Prisma DLL replacement and Next worker/output handling. Workstream F typechecks and mocked tests passed. Resolve repeatability on the current exact source/release revision with the Linux CI workflow and archive its successful run before deployment. Historical unit tests do not replace staging/browser/integration coverage.
- Workstream E: no browser host, no disposable database, and no real business workflow E2E run. Workstream C two-tenant database test is blocked. Workstream F email/PayU remain mocked/unverified. Workstream D backup/restore and migration replay remain blocked.
- Workstream G file is missing. `PERFORMANCE_REPORT.md` states no representative load, latency, query plan or capacity measurement and carries an uncapped organization list limit concern. Do not claim capacity readiness until bounded/tested and measured under isolated staging.
- The worktree has numerous modified and untracked files and an untracked migration. No commit/push was performed (as required). There is no release revision/CI artifact to map to a deployment. A clean reviewable release commit and its passing CI run are prerequisites; no files were staged by this workstream.

## Staging instructions (prepared; not executed)

Do not execute until the project owner provides explicit staging-test authorization and staging infrastructure/access. Provision staging resources that cannot point at production:

1. Create a dedicated Vercel Preview/staging project and a Render staging API plus a **new disposable PostgreSQL database**. Use a staging-only domain chosen by the owner, no production customer data, and test-only email/PayU credentials. Keep database name unmistakably test-only.
2. Connect a reviewed source revision to the `staging` branch. Confirm the worktree changes and untracked migration are intentionally included in that revision; run the repository CI workflow and require a green hosted result.
3. Configure Vercel's `apps/web` Next project and workspace source inclusion. Set only the staging `NEXT_PUBLIC_API_BASE_URL`. Configure Render build/start commands as in the Platform Verification section, pin Node to the CI major/patch, and set `/health/readiness` as health check.
4. In Render staging secrets, set required env vars using actual staging origins. Use staging API/frontend origins for exact CORS and `PUBLIC_APP_URL`; explicitly choose SameSite based on actual site relationship. Set private durable test storage directories and separate test encryption keys. Configure only a controlled email sink and PayU sandbox credentials if the owner approves those external sandbox tests.
5. Review migration SQL and run `pnpm --filter @hrm/api prisma:migrate:status` against the disposable staging DB first. Snapshot/backup before applying the reviewed migration release; execute `pnpm --filter @hrm/api prisma:migrate:deploy` once in the approved Render pre-deploy step (or documented one-off operation), never at app startup. Verify the migration status and `/health/readiness` before smoke tests.
6. Run browser/API smoke tests on staging only: authentication/cookie login-refresh-logout; password reset/invitation via sink; two-tenant denial checks; representative employee/attendance/leave/payroll/report/file flows; API URL/CORS and security headers; provider failures; sandbox PayU only if specifically approved. Do not use production accounts/data or perform live payments.
7. Record deployment revision, CI URL, test database identity, migration status, health result, browser/network errors, cookie behavior, and redacted logs. Restore the DB and private storage into a second disposable target, verify app checks, and capture duration/checksum. Exercise rollback by rolling the application release back while preserving data compatibility, and separately rehearse database recovery by switching to a restored new instance.
8. After sign-off, the owner—not this audit—can schedule production deployment. The same smoke checks, backup point, migration ordering, monitoring and rollback controls must be prepared in production; no production change was authorized or attempted here.

Staging status: **BLOCKED / NOT RUN**. No staging host, Vercel/Render credentials, dedicated test database, browser runner, approved sandbox credentials, or explicit staging execution authorization was available in this workstream.

## Monitoring, logs, health, rollback

- Configure Render `/health/readiness` as deployment readiness and `/health` only as liveness; alert on failed readiness, 5xx rate, latency, restarts, DB pool/connection errors, disk usage, outbox retry/dead-letter counts, email failure counts, and payment verification failures.
- Configure Vercel deployment/error and Web Vitals monitoring plus an approved error-tracking service. Current repo has no verified Sentry integration/configuration. Define alert destinations, ownership, retention, and access control before launch.
- Ensure logs contain request/event IDs and safe error codes, never access/refresh/reset tokens, passwords, payment secrets, full connection strings, or full webhook bodies. Review sanitized historical log findings and resolve whether any real secret was recorded.
- Render instant application rollback does not reverse database migrations. Maintain backward-compatible migrations and a tested DB restore/switch runbook. Persistent disks cause downtime during redeploy, so reflect this in availability expectations or choose object storage.
- Use separate staging/production secret scopes, restrict dashboard access, rotate credentials through the owner's secret manager, and retain prior encryption-key versions needed to read stored files/backups.

## Commands / checks and results

Checks in this H pass were read-only; no build, test, migration, restore, or deployment command was run.

| Command/check | Result |
|---|---|
| `rg --files -g 'vercel.json' -g 'render.yaml' -g 'Dockerfile*' -g '.node-version' -g '.nvmrc'` | Exit 0; no Vercel/Render/Docker/runtime pin manifest found. |
| PowerShell inventory of environment variable names in `.env`, `.env.production.example`, `apps/web/.env.local`, `apps/api/.env` | Exit 0; emitted variable names/presence only; no values. `apps/api/.env` absent. |
| PowerShell comparison of production example names with required production variables | Exit 0; missing `AUTH_COOKIE_SAME_SITE`, `ATTENDANCE_STORAGE_DIR`, `ATTENDANCE_STORAGE_ENCRYPTION_KEY`. |
| `git status --short` | Exit 0; multiple modified and untracked files remain, including the active migration; no H changes were staged. |
| Official Vercel/Render/Prisma docs reviewed | Read-only web research; links cited above. This does not verify project dashboard settings. |

Prior verification relied upon, not rerun here: Workstream F targeted API tests **exit 0, 5 suites/47 tests**; API and web typechecks **exit 0**; its local sandboxed API/web builds had the documented filesystem/worker failures. Workstream A's approved-host historical build success and Workstream F's later failures are both retained as separate evidence. No live staging/production verification is claimed.

## Required project-owner actions

1. Supply the exact Vercel project settings, Render service/runtime/plan/health configuration, actual chosen HTTPS domains, and a non-production staging environment; keep all secrets in dashboards/secret manager.
2. Pin Render Node to match CI and prove Prisma target compatibility with an actual hosted Linux staging build.
3. Correct the production environment template for SameSite and attendance storage; provision and validate all runtime-required settings without sharing values in reports.
4. Choose scalable durable private object storage or explicitly accept Render persistent-disk single-instance/downtime limitations; migrate/reencrypt historical files as needed.
5. Configure encrypted off-account PostgreSQL/file backups, retention and alerts; complete a disposable full restore drill with evidence.
6. Review and include the active untracked migration in a clean release revision, test it against disposable staging, and approve migration/rollback procedure.
7. Obtain a successful current GitHub-hosted CI run; finish isolated tenant/browser/business workflow tests, sandbox integration checks, and performance/load/query-plan checks.
8. Configure monitoring, shared rate limiting for multiple instances, sanitized log review and alert routing.
9. Authorize staging smoke tests explicitly after infrastructure and access are supplied. Do not treat this report as staging deployment authorization.
