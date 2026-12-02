# Production Deployment Checklist

Complete in order. This checklist is not deployment authorization; overall status remains **NO-GO** until owners review evidence and issue a new decision.

## 0. Freeze the release candidate

- [ ] Review every modified/untracked worktree file and confirm ownership.
- [ ] Review `apps/api/prisma/migrations/20261118170000_grant_org_admin_vendor_permissions/`; explicitly include or exclude it.
- [ ] Review `.github/workflows/ci.yml`; include it in the release and require it through branch protection.
- [ ] Create a clean reviewed release commit via the normal process. Evidence: SHA, approvals, no unreviewed changes.
- [ ] Use Node `24.22.1` from `.node-version` in CI/Render; select Node 24.x in Vercel. Use pnpm `10.5.2` from `packageManager`.

## 1. Prove builds and dependency state on that SHA

- [ ] On Linux run shared build, Prisma generation/schema validation, API/web typechecks, API/web lint, full API tests and API/web builds.
- [ ] Require green hosted CI on the exact release SHA; record run URL/ID and logs.
- [ ] Confirm Prisma target matches Render's Linux/OpenSSL runtime. Resolve API Windows DLL rename `EPERM`; don't kill unknown processes or delete generated files as a workaround.
- [ ] Run `pnpm audit` and `pnpm audit --prod` on the release lockfile; retain timestamped results and advisory disposition.
- [ ] Build Vercel Preview with Preview variables; do not promote the local `.env.local` build output.

## 2. Provision isolated staging

- [ ] Create Vercel Preview, Render staging API and a new disposable PostgreSQL DB in the intended region. Never use `hrm_dev` or production for these checks.
- [ ] Set staging `DATABASE_URL` only to that disposable DB. Verify database identity before migrations/writes.
- [ ] Configure a controlled email sink and PayU sandbox only if integration verification requires them.
- [ ] Configure private staging file storage and test-only encryption keys.
- [ ] Set `NODE_ENV=production`, `DEPLOYMENT_ENV=staging`, and explicitly select `PAYMENT_PROVIDER_MODE=disabled` or `payu` with `PAYU_ENV=test`. The production PayU endpoints and synthetic sandbox completion mode are refused for this stage.
- [ ] Record app/API/DB versions and secret-safe configuration evidence; never include values in reports/logs.

## 3. Rehearse migrations, backups and restore

- [ ] Against disposable staging only, run `pnpm --filter @hrm/api prisma:migrate:deploy` and verify `pnpm --filter @hrm/api prisma:migrate:status`.
- [ ] Review migration ordering, data changes, locking, compatibility and the active migration. Capture schema and control totals.
- [ ] Enable encrypted managed backups/PITR and separate encrypted logical backups with approved retention, access controls and alerts.
- [ ] Restore into a second new disposable DB; verify checksums, migrations, readiness, tenant controls and representative records.
- [ ] Restore encrypted document/attendance blobs and key versions alongside DB metadata. Record duration, RPO/RTO, readability and approved teardown.

## 4. Complete security and tenant-isolation gates

- [ ] Run two-tenant DB tests across employees, attendance, leave, payroll, vendors, documents/files, reports/exports, settings and platform permissions.
- [ ] Include admins, HR, employees, manager/custom roles and platform scopes. Attempt cross-tenant IDs in paths, bodies, filters, nested relations, exports and file downloads.
- [ ] Confirm denied mutations leave sentinels/audit state unchanged and responses/exports/files never reveal another tenant's data.
- [ ] Verify role/permission changes take effect on the next request; inactive memberships/sessions are rejected.
- [ ] In real supported browsers verify production CORS, OriginGuard, CSRF-sensitive cookies, Secure/HttpOnly/SameSite behavior and redirect origins.
- [ ] Configure edge/shared rate limits for login/reset/activation/demo. Implement shared state before API replicas; verify client-IP behavior through the trusted proxy chain.

## 5. Choose storage, scaling and connection topology

- [ ] Choose (a) owner-accepted single API instance with Render persistent disks and documented downtime, or (b) implement/test shared private object storage. Current code has no object-storage adapter.
- [ ] Ensure `DOCUMENT_STORAGE_DIR` and `ATTENDANCE_STORAGE_DIR` are absolute private durable paths for the chosen topology.
- [ ] Generate separate 32-byte encryption keys represented by 64 hex characters; escrow/version them in a KMS/secret store; retain old versions through backup expiry and document rotation.
- [ ] Test encryption, private ACLs, uploads, readback, failure cleanup and DB/blob recovery.
- [ ] Calculate runtime DB connection budget across maximum API replicas, workers, migration and admin jobs. Set bounded Prisma pools/timeouts; test provider-pooler transaction semantics.
- [ ] Verify outbox claim/retry/idempotency under concurrent workers before horizontal scaling.

## 6. Configure provider environments

### Vercel frontend

- [ ] Project root is `apps/web`; workspace dependencies and root lockfile resolve in build.
- [ ] Set `NEXT_PUBLIC_API_BASE_URL` to the HTTPS API origin for both Preview and Production. Production builds fail if it is absent, non-HTTPS, or includes a path/query/fragment.
- [ ] Verify each new build uses the intended environment; variables are public browser configuration, not secrets.
- [ ] Protect Preview deployments where they may access staging/customer-like data.

### Render API

- [ ] Pin Node `24.22.1` and pnpm `10.5.2`.
- [ ] Build command: `pnpm install --frozen-lockfile && pnpm --filter @hrm/shared build && pnpm --filter @hrm/api build`.
- [ ] Start command: `pnpm --filter @hrm/api start:prod`.
- [ ] Set HTTP health check `/health/readiness`; separately monitor `/health` liveness.
- [ ] In Render environment set `NODE_ENV=production`, `DEPLOYMENT_ENV=production`, Render-assigned `PORT`, `API_HOST=0.0.0.0`, `DATABASE_URL`, `JWT_SECRET`, exact HTTPS `CORS_ORIGIN`, explicit `AUTH_COOKIE_SAME_SITE`, explicit `PAYMENT_PROVIDER_MODE=payu` or `disabled`, `EMAIL_PROVIDER_URL`, `EMAIL_PROVIDER_API_KEY`, `DOCUMENT_STORAGE_DIR`, `ATTENDANCE_STORAGE_DIR`, `DOCUMENT_STORAGE_ENCRYPTION_KEY`, `ATTENDANCE_STORAGE_ENCRYPTION_KEY`.
- [ ] If payments are enabled, set `PAYU_ENV=production` and production PayU credentials/callback URLs. API startup rejects test PayU in the production deployment and sandbox payment mode in every production runtime.
- [ ] Set `PUBLIC_APP_URL` to the frontend HTTPS origin when using commerce, generated URL flows or PayU (required for PayU mode).
- [ ] Optional controls as needed: `LOG_LEVEL`, `OUTBOX_POLL_INTERVAL_MS`, `DOCUMENT_MAX_FILE_SIZE_MB`, `PAYMENT_GRACE_PERIOD_DAYS`, `ORDER_ACCESS_SECRET`.
- [ ] Keep `DEMO_MODE_ENABLED=false` and `DEMO_MODE_ALLOW_PRODUCTION=false`. Use `PAYMENT_PROVIDER_MODE=disabled` until live PayU has passed staging verification and is approved.
- [ ] Compare `.env.production.example` with `apps/api/src/config/env.validation.ts`; do not copy the incomplete template unchanged.
- [ ] Verify SIGTERM/Nest shutdown hooks drain requests and outbox tasks within the host shutdown window.

### Managed PostgreSQL

- [ ] Create owner-approved DB plan/region with TLS, provider encryption at rest, private networking/access control and maintenance window.
- [ ] Choose direct or pooled URL; test Prisma compatibility and cap client connections.
- [ ] Enable encrypted backups/PITR and external encrypted logical backups; define KMS ownership, retention, restore identities and alerts.

## 7. Verify email and payments

- [ ] Test reset/operational email in staging with controlled recipients; verify provider rejection, timeout and alert behavior.
- [ ] Invitation email is unavailable until an implementation exists and passes tests; do not promise automated invite emails.
- [ ] Keep PayU disabled until sandbox checkout, callback signature, server Verify Payment, replay/idempotency, failure and provisioning pass.
- [ ] For approved sandbox use set `PAYMENT_PROVIDER_MODE=payu`, `PAYU_ENV=test`, `PAYU_MERCHANT_KEY`, `PAYU_MERCHANT_SALT`, `PAYU_SUCCESS_URL`, `PAYU_FAILURE_URL`, `PUBLIC_APP_URL`; set `PAYMENT_WEBHOOK_SECRET` only for the generic signed webhook.
- [ ] Do not promise automatic renewal/refunds; they are not implemented.

## 8. Monitoring and operations

- [ ] Configure a real error-tracking integration; `SENTRY_DSN` in the guide is not wired in inspected source.
- [ ] Alert on API 5xx/latency, readiness, DB pool saturation, outbox backlog/retries, email/payment errors, storage capacity and backup/restore failures.
- [ ] Configure uptime check `/health`; monitor readiness without exposing secrets or rate-limiting probes.
- [ ] Assign incident/deployment/restore/security owners; verify alert delivery and communications.
- [ ] Approve RPO, RTO, retention, launch window, migration owner and rollback authority.

## 9. Staging release gate

- [ ] Apply staging migration and verify readiness.
- [ ] Complete desktop/tablet/mobile browser journeys: auth, employees, attendance camera/location, leave approvals, payroll access, documents, reports, platform admin, loading/error/empty states.
- [ ] Complete provider sandbox, synthetic performance, concurrency and multi-replica tests appropriate to the selected topology.
- [ ] Record commands, timings, screenshots/test IDs, migration state and rollback/restore evidence.
- [ ] Obtain security, database, product and operations approval; request a fresh production go/no-go decision.

## 10. Production deployment (only after explicit renewed GO)

- [ ] Confirm exact reviewed SHA passed staging and all release gates.
- [ ] Verify production backup/PITR, file durability and encryption-key recovery.
- [ ] Run `pnpm --filter @hrm/api prisma:migrate:deploy` once from an approved migration job using production `DATABASE_URL`; never migrate on API startup.
- [ ] Verify migration status/readiness, then deploy API and Vercel from that same SHA.
- [ ] Verify HTTPS, CORS, host-only cookies, SameSite and OriginGuard on real domains.

## 11. Post-deploy smoke and rollback

- [ ] Check `/health`, `/health/readiness`, API error/latency, DB connections and outbox lag.
- [ ] Test login/refresh/logout, tenant-scoped read, denied cross-tenant sentinel, private file upload/readback, controlled email and backup status.
- [ ] Test payments only if explicitly enabled and approved, using provider-approved flow.
- [ ] If unhealthy, stop promotion and route back to prior application revision. Do not reverse SQL ad hoc. Restore to a new DB only under reviewed plan, validate data/files, and switch after owner approval.
- [ ] Preserve deploy IDs, logs, migration state and backup checksums; reopen traffic only with incident owner approval.
