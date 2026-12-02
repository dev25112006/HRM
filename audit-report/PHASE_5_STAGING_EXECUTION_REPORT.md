# Phase 5 — People Pilot Staging Deployment and Integration Testing

**Review date:** 2026-11-21  
**Execution mode:** Read-only gate review and runbook preparation.  
**Staging result:** **NOT DEPLOYED — not ready for execution.**

## 1. Executive summary

Phase 5's approval gate is not satisfied. The preceding reports document unresolved owner actions for potential credential exposure, no successful Linux/hosted web production build or CI run, no owner approval of the extensive worktree and migrations, and no staging resources provisioned. The Phase 4 infrastructure report explicitly says no provider account/resource was accessed or created and that host, CA, empty state, and backup plan remain unverified.

The pasted request requires explicit owner approval before connecting to a database, applying migrations, bootstrap/provisioning, or deploying. No separate approval for those gated actions was given. Therefore none were attempted. This report records blockers and the safe execution sequence; it does not claim any staging test passed.

## 2. Staging resource identity and deployment version

| Item | Result |
|---|---|
| Provider resources | **None confirmed.** Phase 4 reports no Vercel project, Render API service, managed PostgreSQL database, or persistent disk created. |
| Database name/host/port | **Not verified.** Intended logical name is `peoplepilot_staging`; no provider resource identity or connection target is available. |
| TLS chain / CA digest / DB identity | **Not verified.** No certificate, credential identity, TLS handshake, or SQL read was performed. |
| Empty isolated DB state | **Not verified.** No database was contacted. |
| Deployed version/commit | **No deployment.** Local HEAD is `3e34316b6dd991e02eee89b8e03b6366457e7041`, but at the read-only inventory snapshot before this report was created the worktree had 100 modified tracked paths, 72 untracked paths, and 0 staged. This is not an approved or deployed release SHA. |
| Web/API URLs and health endpoints | **Unavailable.** No deployed frontend/API exists to check. |

No resource IDs, hostnames, URLs, credentials, or database results are available to report.

## 3. Approval gates from prior reports

### Phase 1 — credential and log owner actions: unresolved

- `.dev-account-2` remains tracked and contains a credential candidate. The authorized owner has not verified the account or approved the rotation/revocation and untracking process in the reviewed reports. Do not test the credential.
- `api-live.log` origin remains unknown. Prior scans found password/token-shaped values, but activity and association with genuine credentials are unverified. The log owner must identify its source and an authorized owner must revoke any confirmed active credentials/sessions.
- Phase 1 remediation reports explicitly state credential exposure is not resolved until owner verification and rotation/revocation are completed. No secrets were read or reproduced for this phase.

### Phase 2 — build and CI: unresolved

- Prior isolated Windows evidence: API production build passed in a temporary copy; web production build failed with Node `child_process.fork()` `EPERM`.
- Linux production build and hosted GitHub Actions result remain **not obtained**. The local report records WSL access denied, Docker Linux engine permission denied, invalid GitHub CLI authentication and blocked GitHub API connectivity. No hosted workflow was triggered.
- Prior isolated unit/static evidence (earlier snapshot only): 48 API suites / 470 tests passed, API/web/shared typechecks passed, Prisma schema validation passed, API lint passed with 287 warnings, web lint passed with 42 warnings. These results do not substitute for Linux CI on the approved release SHA.

### Phase 3 — worktree and migration approvals: unresolved

- The Phase 3 review records 100 modified tracked paths, two new Prisma migrations, CI and many untracked source/report/output files. It recommends explicit release selection, with no blanket add.
- No owner release approval for this worktree or either migration is recorded. Migration review is static only; no migration status was retrieved from a database.

### Phase 4 — infrastructure: not provisioned

- Vercel, Render, database, TLS CA, persistent storage, backups, and recovery targets are preparation only. There is no resource identity to validate.
- Phase 4 calls for owner approval of provider accounts/cost/region/RPO/RTO and the listed setup gates before resource creation.

## 4. Migration, bootstrap, and plan verification

| Check | Result | Why |
|---|---|---|
| `peoplepilot_staging` identity and empty state | **NOT RUN** | No database exists/has been verified, and no connection approval. |
| Prisma `migrate deploy` | **NOT RUN** | Requires a verified new isolated DB and separate explicit approval. |
| Prisma migration status | **NOT RUN** | Would connect to a DB; target not available or approved. |
| Table/index/FK/permission verification | **NOT RUN** | Requires post-migration DB reads. |
| Staging Platform Super Admin bootstrap | **NOT RUN** | Requires migration completion, verified TLS/identity, one-time secret, and separate explicit approval. |
| Demo org provisioning | **NOT RUN** | Requires approved staging database/catalog, bootstrap marker, secret handling, and explicit approval. |
| Catalog pricing, 10/50 seat limits, module/role entitlements | **NOT VERIFIED** | Must be read from the populated staging catalog, not inferred from seed expectations. |

No database command, migration, bootstrap, seed, or provisioning command was executed. `hrm_dev` and production were not accessed.

## 5. Integration and browser test results

No deployed staging environment exists, so all staging integration checks are **NOT RUN**. “Not run” is not a pass or failure.

| Test area | Result | Required evidence after approval |
|---|---|---|
| Platform Super Admin login and platform plan management | NOT RUN | Browser login, authorized plan view/manage actions, 403 for unpermitted role. Never expose credentials in capture. |
| Organization Admin login/subscription actions | NOT RUN | Only supported org subscription actions succeed; no platform plan management. |
| HR and Employee restrictions | NOT RUN | Subscription mutation attempts rejected; allowed HR/employee workflows remain functional. |
| Two-tenant employee/document/attendance/payroll/vendor boundaries | NOT RUN | Organization A receives denials/empty safe responses for B IDs, exports and file downloads; test each role. |
| Employee create/edit | NOT RUN | Create/edit tenant-local employee and verify seat/permission enforcement. |
| Attendance punch/photo/location | NOT RUN | Check in/out, 5 MB image cap, valid image types and configured location policy. |
| Leave apply/approve | NOT RUN | Applicant and approver journeys plus cross-tenant checks. |
| Payroll | NOT RUN | Authorized calculation/approval/read paths and restricted roles; no real payroll/customer data. |
| Recruitment/candidate workflow | NOT RUN | Create/update/review and organization boundary checks. |
| Vendor workflow | NOT RUN | Organization-local vendor access and permission enforcement. |
| Reports/exports/settings | NOT RUN | Tenant scoping for filters, downloads, and organization settings. |
| Documents | NOT RUN | PDF/JPEG/PNG upload, configured size cap, private retrieval, tenant authorization and encryption. |
| Attendance evidence storage | NOT RUN | JPEG/PNG/WebP upload ≤5 MB, encrypted write/read and tenant authorization. |
| File persistence/restart | NOT RUN | Test both storage directories below `/var/data` survive approved API restart/redeploy; confirm restrictive ownership/modes. |
| Email and password reset | NOT RUN | Controlled sink delivery; reset expiry/single use, session revocation and no sensitive data in logs. |
| CORS/cookies/CSRF/session | NOT RUN | HTTPS origin allowlist, secure HttpOnly cookies, same-site behavior, cross-origin write rejection and logout revocation in real browsers. |
| PayU sandbox/subscription | NOT RUN | Approved sandbox only: server amount/hash, callback signature and server verification, invalid/duplicate callback rejection, idempotency, success/failure and activation only after verified payment. No live payment. |
| API health/readiness and frontend | NOT RUN | `/health`, `/health/readiness`, HTTPS frontend; readiness should be 200 only after DB/schema checks. |
| Logging/monitoring/backup/restore | NOT RUN | Verify redaction, provider alerts, DB/file backups, key escrow, restore drill and recorded RPO/RTO. |
| Rollback | NOT RUN | No deployment exists to roll back. Preserve exact prior release and restore plan after initial staging deploy. |

No screenshots or live safe evidence exist. No test was marked passed.

## 6. Safe execution sequence after gates and explicit approvals

These are preparation steps only. Do not execute the DB/deployment steps until their approvals are obtained.

1. Resolve or formally accept Phase 1 credential/log findings; preserve owner evidence without copying secrets.
2. Review and explicitly select the release paths from the Phase 3 inventory. Obtain a successful Linux CI run (shared, Prisma generation, API/web builds, typechecks, lint and API tests) on the exact clean release SHA. Review both migrations and approve them for staging.
3. Obtain explicit owner approval to provision Vercel/Render/managed Postgres and disk; create the separate staging project/resources using Phase 4 configuration. Record resource IDs and cost approval.
4. Before any database connection, two-person-check provider resource ID, exact name `peoplepilot_staging`, external FQDN and port, unique staging DB identity, TLS hostname/chain, CA SHA-256, new empty state, no imported production data, and API ingress allowlist. If any is ambiguous, stop.
5. Obtain a separate explicit owner approval for database access and migration deployment. Use only the reviewed staging secret target in an approved isolated operator environment; ensure the root development `.env` cannot select the destination. Run schema validation, the approved migration deploy command, then migration status and schema/table/index/permission checks. Capture sanitized output and exit codes. Never use `migrate reset`, `db push`, seeds or production URLs.
6. Obtain separate explicit approval for bootstrap, then follow `audit-report/STAGING_DEPLOYMENT_GUIDE.md` staging-only CLI steps. Keep admin password and one-time secret out of terminal history/logs. Verify only by secure login; transfer credentials through the approved secret manager.
7. Read the actual Professional/Enterprise plan catalog and validate prices, module entitlements, 10/50 seat limits, pending invitation reservation, lifecycle and permission mappings. Provision demo orgs only after separate approval; ensure no payment/billing event is generated by demo provisioning.
8. Configure API/Vercel environment variables and private persistent storage; deploy only after a separate explicit deployment approval. Record reviewed SHA, release identifiers, build output, health/readiness evidence, rollback revision, and owner/operator.
9. Run the test matrix above with synthetic staging-only data and PayU sandbox only after payment approval. Store screenshots without credentials/PII and sanitized request/response evidence. Track failures and retest fixes.
10. Verify rollback and recovery without overwriting the only DB/disk: use a new isolated recovery target, validate application+schema compatibility, and require owner approval before traffic cutover.

## 7. Rollback instructions (not executed)

- Stop promotion on build, readiness, security, or data-integrity failure. Keep the deployment isolated and prevent new user writes if relevant.
- For an application-only issue, use provider rollback to the previously verified staging release after confirming it is compatible with the migrated schema. Do not automatically reverse SQL.
- For DB recovery, create a separate recovery database using provider PITR or an approved logical backup. For files, restore to a separate disk/service using a matching backup and matching encryption keys. Validate references, checksums, representative decrypt/read, readiness, and smoke tests before any cutover.
- Never restore over `hrm_dev` or production; never reset/truncate the staging DB. A Render disk snapshot restore overwrites disk state and can lose later writes; do not restore on the only copy.
- Record approver, incident/recovery point, DB and file backup identifiers, matching key version IDs (not key material), checks, elapsed time, and decision. No rollback was possible or performed because nothing was deployed.

## 8. Security findings and remaining risks

- **Blocking owner action:** tracked `.dev-account-2` credential candidate remains unverified/unrotated; its contents are not reproduced here.
- **Blocking owner action:** `api-live.log` origin and password/token-shaped values remain unverified; do not claim active credentials without owner evidence. Revoke any confirmed active credentials/sessions.
- **Build blocker:** Linux web/API CI result absent for approved release SHA; Windows web build has known `spawn EPERM`.
- **Release blocker:** large dirty worktree; no deployment SHA can represent the reviewed current tree.
- **Infrastructure blocker:** no staging database/service/domain/disk; identity, strict TLS and empty state cannot be verified.
- **Migration blocker:** migration status and post-migration schema/permissions are unknown.
- **Integration blocker:** no browser/API/PayU/email/file-storage/backup/restore staging tests executed.
- Existing Phase 3/4 findings remain: environment templates incomplete, Node CI/Render patch mismatch, CI lacks standalone Prisma validate step, and backup RPO/RTO/cost need owner confirmation.

## 9. Final recommendation and explicit non-actions

**Staging readiness: NOT READY.** Resolve the approval gates and blockers above first. The current reports do not support provisioning, migration, bootstrap, provisioning, deployment, or integration-test claims. Staging results, once obtained, will not by themselves establish production readiness.

This Phase 5 review did not log in to providers, connect to a database, run SQL/Prisma status/migrations, bootstrap/provision accounts, seed data, run payments, deploy, generate or change secrets, or modify application/environment configuration. It did not stage, commit, push, reset, stash, or delete project files. No screenshots or passing staging test results are claimed.
