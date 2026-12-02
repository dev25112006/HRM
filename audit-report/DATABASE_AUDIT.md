# Database Audit

Date: 2026-11-18. No database writes or migrations were performed during this audit.

## Schema and migration result

- Prisma schema: PostgreSQL datasource, Prisma Client generator; `mustChangePassword Boolean @default(false)` is present on `User` with optional temporary-password expiry.
- `pnpm --filter @hrm/api prisma:validate`: **PASS**.
- Read-only `pnpm --filter @hrm/api prisma:migrate:status`: **PASS** against database `hrm_dev` at local `localhost:5432`; **19 migrations found, database schema up to date**.
- The status command required an approved out-of-sandbox retry because Prisma schema engine execution was rejected with Windows `spawn EPERM` in the sandbox. It completed read-only and reported no pending migrations.
- No production/staging database was inspected. This does not establish production migration status or backup integrity.

## Model inventory

Models include organizations and identity (`Organization`, `User`, `Role`, `Permission`, `RolePermission`, `OrganizationMembership`, sessions/password reset); organization structure and workforce (`Branch`, `Department`, `Designation`, `EmployeeProfile`, `EmploymentRecord`); attendance (`Shift`, `EmployeeShiftAssignment`, `AttendanceRecord`); leave (`LeaveType`, `LeaveBalance`, `LeaveBalanceLedger`, `LeaveApplication`, `LeaveApproval`, `LeaveAttachment`); payroll (`SalaryStructure`, `SalaryComponent`, `SalaryStructureComponent`, `EmployeeSalaryAssignment`, `PayrollPeriod`, `PayrollRecord`); recruitment (`JobOpening`, `Candidate`, `JobApplication`, stage history, interviews/feedback, offers); vendors and documents (types, requirements, employee docs, versions, reviews); subscriptions/platform invitations/demo/audit/settings; commerce (`Product`, `PlanPrice`, `CommerceCustomer`, orders/items/payments/webhook events/outbox/email attempts) and `ProvisioningRequest`.

Enums model organization/vendor/employment/attendance/leave/subscription/payroll/document/commerce states.

## Constraints and tenant boundaries

- UUID primary keys are broadly used. Organization slug, user email, permission key and appropriate organization role key are unique.
- Membership is unique by `(userId, organizationId)`; role relation uses `(roleId, organizationId)` to keep role scope tenant-bound.
- Organization-owned domain models generally carry `organizationId`; organization relation cascades are explicit in schema. User relations choose Cascade, SetNull or Restrict according to role/history semantics.
- Indexes cover common organization/status/foreign key query paths in the Prisma schema; exact query-plan adequacy was not measured against representative production volume.
- Tenant services and guards are present; cross-tenant access tests on a two-org database were not run. Vendor isolation has focused service tests and prior local smoke evidence, but not a two-tenant API negative test in this run.

## Safety, reliability and performance

- Local schema/migration history agree. Migration directories are not evidence that a production database is migrated.
- No reset, migration deployment, seed, or table mutation was executed.
- Pagination/filter DTOs exist in several list endpoints, but unbounded-read behavior was not exhaustively inspected for all routes.
- Prisma transaction patterns exist in billing, provisioning, payroll/leave ledger and other state transitions; concurrency/race behavior lacks DB integration tests.
- Docker Compose contains only PostgreSQL and a named data volume; it does not configure production backup or restore.
- Render PostgreSQL SSL and connection-pool parameters must be confirmed from the deployment provider URL/configuration; no production connection string was opened or reported.
- No load or query-plan measurements were performed.

## Required next database checks

1. In an isolated staging database, run `prisma migrate status` and confirm expected database target before any deploy.
2. Run database-backed cross-tenant tests for employee, attendance, leave, payroll, vendors, documents, and reports.
3. Validate provider SSL/pooling settings and connection limits.
4. Configure automated backups and complete a restore drill before real customer data.

## Database and storage recovery audit update — 2026-11-18

The schema validates with Prisma 6.19.3 using a dummy URL; 19 ordered migration folders are present and each has SQL. Static schema inventory is 59 models, 137 indexes, 48 composite unique constraints, 17 field-level unique constraints, and 165 relation annotations. Existing audit evidence records an earlier read-only `hrm_dev` status as 19 migrations/up to date. A fresh read-only retry in this pass failed before migration history could be queried because Windows blocked Prisma `schema-engine-windows.exe` with `spawn EPERM`; current database status could not be independently re-confirmed. No migration was applied.

No backup automation, restore job, object storage integration, or Render persistent disk configuration is present in repository/Compose. Docker Compose is local PostgreSQL with a local named volume only. Document blobs are locally stored and AES-256-GCM encrypted; attendance images are locally stored, signature-validated, but not encrypted at rest by the storage class. Render service filesystems are ephemeral by default unless a persistent disk is configured. No backup or restore drill was performed, and no disposable test DB was available. See `audit-report/SPRINT_PART_4_DATABASE_RECOVERY.md` for a safe dump/restore procedure and a proposed backup policy, clearly marked as unconfigured targets.

Release blockers: confirm Render database plan and PITR window, configure external encrypted logical/file backups and retention/alerts, select durable private file storage (prefer object storage for multi-instance scale), escrow document encryption key, validate database pool capacity, complete restore drill in a new disposable DB, and re-run migration status in an environment where Prisma schema engine can execute. No production settings or credentials were available.

## Final RC verification addendum — 2026-11-18

Current typechecks and Prisma schema-only validation pass, but the current Prisma migration-status query is blocked before reading history by schema-engine `spawn EPERM`; earlier local `hrm_dev` up-to-date evidence is historical. No migrations or DB writes were performed. No disposable DB/restore drill exists. Existing backup procedure remains a recommendation, not evidence of configured backups. See `SPRINT_PART_4_DATABASE_RECOVERY.md` and `FINAL_RELEASE_CANDIDATE_REPORT.md`.

## Final release-candidate verification — 2026-11-18

This current pass supersedes conflicting earlier check results. API production build still fails during Prisma Client generation with Windows DLL rename `EPERM`, including an approved outside-sandbox retry. Web production build passes only when directed to a fresh isolated output directory and run outside the sandbox; default `.next-production` failed `EINVAL`, and the sandboxed isolated build failed worker spawn `EPERM`. Shared package build and API/web typechecks pass. API lint exits zero with 264 warnings; web lint exits zero with 43 warnings and reports `next lint` deprecation. Full API unit suite: 38 suites / 346 tests pass. No isolated DB integration or browser E2E ran. A fresh `pnpm audit --prod` found 9 production advisories (5 high / 4 moderate). Docker access is denied, test DB/backup preflight inputs are absent, and the configured E2E target is `hrm_dev`, not an established isolated database. Email/PayU settings are absent; no backup restore or load test occurred.

The web build initially modified `apps/web/tsconfig.json` and `apps/web/next-env.d.ts` to point at its temporary output; those generated edits were restored. No product implementation files were changed in this final verification. Source review identified an uncapped `GET /organizations` limit with eager membership/role-permission includes; measure and add a maximum before release. Metadata-only log scan found 32 short `token` and 64 short `password` assignment matches in stale `api-live.log`; values were withheld and no conclusion about actual secrets is made. An owner should inspect a sanitized copy and rotate any real credential if present. See `FINAL_RELEASE_CANDIDATE_REPORT.md` for detailed evidence, disposition and blockers. Final decision: **NOT READY FOR DEPLOYMENT**.
