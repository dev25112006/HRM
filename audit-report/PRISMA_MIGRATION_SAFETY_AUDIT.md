# Prisma Migration Safety Audit

Date: 2026-11-30

## Executive summary

Verified target: `127.0.0.1:15432/hrm_demo_subscriptions`, schema `public`.

The local worktree has 32 migration directories. Read-only Prisma status and a direct read-only query of `_prisma_migrations` show 28 completed migrations and four pending migrations:

- `20261130110000_public_recruitment`
- `20261130130000_employee_experience_modules`
- `20261130150000_asset_return_condition`
- `20261130170000_grant_hr_manager_ai_chat`

Five earlier migration directories are untracked locally but already applied in the database. Their local SHA-256 SQL checksums match the database records exactly. This explains why they are not pending, but their lack of tracked Git provenance is a release-control risk.

Final verdict: **NEEDS FURTHER INVESTIGATION**. Do not deploy the pending chain from this dirty/untracked worktree until migration provenance and the full schema/application diff are reconciled.

No migration, reset, `db push`, seed, write query, service start/stop, or migration-history modification was performed.

## Database identity and migration history

The demo URL was read from `apps/api/.env.demo-subscriptions.local`; credentials were never printed. The host was pinned in memory to `127.0.0.1` before every database operation.

Direct `_prisma_migrations` inspection found 28 rows. Every applied row had `finished_at`, `applied_steps_count = 1`, `rolled_back_at = NULL`, and no logs. No failed or rolled-back migration was found.

Applied untracked migrations and checksum comparison:

| Migration | Result |
|---|---|
| `20261128160000_reports_view_permission` | applied; checksum `fa9ec881…d89f73c` matches local SQL |
| `20261129130000_update_professional_enterprise_pricing` | applied; checksum `69bc2ab7…b1acde5` matches |
| `20261129150000_refresh_subscription_business_entitlements` | applied; checksum `88725827…4331e8` matches |
| `20261129170000_professional_enterprise_capabilities` | applied; checksum `412fc530…ffa60293` matches |
| `20261130100000_account_access_notifications` | applied; checksum `50087c98…107584` matches |

The four later migrations have no database history rows and are pending. No duplicate migration names were found among the 32 local directories.

## Git and inventory findings

All nine SQL files requested by the task are untracked in the current worktree. The worktree also contains extensive unrelated modifications and untracked reports/source files. The five applied migration files are not tracked in the current Git index even though their exact contents/checksums are present in the database history.

The supplied state said `apps/api/production-schema-diff.sql` was clean/untracked. Actual inspection found no file at that path. A root-level untracked `production-schema-diff.sql` exists instead. This location/provenance mismatch must be resolved.

## Review of all nine untracked migrations

### `20261128160000_reports_view_permission`

Adds `reports.view` and grants it to organization-scoped `org_admin` and `hr_manager` roles. Deterministic permission ID and `ON CONFLICT DO NOTHING` make it idempotent. No destructive operations.

### `20261129130000_update_professional_enterprise_pricing`

Validates the two HRM plans, updates employee caps, deactivates non-approved active prices, and inserts new INR monthly/yearly price versions. Transactional and preserves historical prices. It mutates subscription/catalog business data and can lock plan, price, and subscription rows. It assumes exactly two matching plans.

### `20261129150000_refresh_subscription_business_entitlements`

Updates plan and active subscription entitlement JSON with workforce caps and per-user fees. Transactional, non-destructive, but changes live subscription snapshots and requires billing/product approval.

### `20261129170000_professional_enterprise_capabilities`

Updates catalog capability flags and module arrays. It intentionally removes Enterprise modules/flags from Professional and adds them to Enterprise. Transactional, but not merely additive; existing subscription snapshots are intentionally left unchanged.

### `20261130100000_account_access_notifications`

Creates account-access enums, blocking columns/index/FK, `AccountAccessHistory`, and `Notification` with indexes and uniqueness. Applied successfully. DDL is not guarded with `IF NOT EXISTS`. User actor/recipient FKs are global User references rather than composite organization FKs, so application authorization must enforce organization membership.

### `20261130110000_public_recruitment`

Adds publication enums and fields to recruitment tables, backfills publication status/timestamps, adds application reference-number uniqueness, makes stage-history `changedById` nullable, and creates indexed `PublicJobEvent` with an organization/job-opening composite FK. New defaults preserve existing rows, but ALTER/UPDATE locks and duplicate reference data must be reviewed.

### `20261130130000_employee_experience_modules`

Creates Training, Helpdesk, Asset, and AssetRequest tables, checks, indexes, composite tenant FKs, and permissions. Grants self permissions to employees and self/management permissions to organization admins and HR managers. It is transactional but plain DDL is not rerunnable manually. Actor fields reference global Users, so service-level tenant checks remain required. The partial active-asset index allows only one active assignment per asset.

### `20261130150000_asset_return_condition`

Adds nullable `AssetRequest.returnCondition` and a check for `NEW`, `GOOD`, `FAIR`, `DAMAGED`, or null. Existing rows are preserved. Depends on the employee-experience migration and is not manually rerunnable.

### `20261130170000_grant_hr_manager_ai_chat`

Adds no schema objects. Idempotently grants existing `ai.chat` to organization-scoped `hr_manager` roles. It depends on `ai.chat` being inserted by `20261130130000`; if absent, it inserts nothing. It grants no platform or employee permissions.

## Pending migration compatibility

The required order is chronological. Public recruitment is independent of employee-experience tables. Asset return condition requires `AssetRequest`. The HR Manager AI grant requires the permission created by the employee-experience migration.

Read-only object checks confirmed:

- Present: `Notification`, `AccountAccessHistory`.
- Absent: `PublicJobEvent`.
- Absent: `TrainingProgram`, `TrainingEnrollment`, `SupportTicket`, `SupportTicketComment`, `SupportTicketAttachment`, `HrAsset`, `HrAssetAssignment`, `AssetRequest`.
- Absent permission rows: `training.self`, `training.manage`, `helpdesk.self`, `helpdesk.manage`, `assets.self`, `assets.manage`, `ai.chat`.

Thus the database state is consistent with the four pending migrations and is not yet compatible with the current Enterprise employee-module runtime.

## Schema consistency

`node scripts/prisma.cjs validate` passed. The current schema includes the pending public-recruitment and employee-experience models/fields, so it describes a later logical schema than the target database. This is expected while migrations are pending, but it prevents live feature verification.

Specific expected differences:

- `AssetRequest.returnCondition`, public recruitment enums/fields, and `PublicJobEvent` are schema-side but absent in the database.
- Account access and notification models are schema-side and present in the database.
- Composite organization FKs in the employee migration align with schema tenant isolation. The SQL omits explicit `ON UPDATE`, which PostgreSQL defaults to `NO ACTION`, matching the schema declarations.
- The partial active-assignment index is database-specific and not fully expressible in Prisma DSL.

The broad dirty worktree prevents a reliable deployment diff separating this feature from unrelated schema changes.

## Data-integrity and tenant-isolation risks

1. Applied migrations are untracked locally; release provenance is incomplete.
2. Pending DDL is plain `CREATE`/`ALTER` and must be applied only in ordered Prisma history.
3. Actor/recipient User FKs in several new tables do not prove that the User belongs to the recorded organization; service checks remain mandatory.
4. Pricing and entitlement migrations change live business snapshots and need explicit product/billing approval.
5. The employee-feature tables and permissions are absent, so current Enterprise module access cannot work against this database yet.

## `production-schema-diff.sql` assessment

The only discovered artifact is root-level untracked `production-schema-diff.sql`; `apps/api/production-schema-diff.sql` does not exist. It resembles a Prisma-generated diff for earlier foundation/document/attendance/subscription changes and contains enum alterations, FK drops/recreates, table creation, and indexes. It is not represented in `_prisma_migrations` and was not executed. Treat it as an unreviewed deployment artifact, not as migration history or a substitute for ordered migrations.

## HR Manager Enterprise readiness

Application code contains Enterprise module identifiers, backend entitlement checks, management permissions, employee self-service permissions, and organization-scoped AI logic. Static validation and focused authorization tests previously passed.

The target database is not ready: the required tables and permissions are absent, and the AI grant cannot work before `ai.chat` exists. No live HR Manager module or AI verification is claimed.

## Prioritized fixes

1. Reconcile the five applied-but-untracked migration files with the authoritative Git branch; do not edit `_prisma_migrations`.
2. Resolve the `production-schema-diff.sql` path/provenance discrepancy; do not execute it.
3. Obtain product/billing approval for pricing and entitlement mutations.
4. Back up the verified demo database and separately authorize migration deployment.
5. Apply the four pending migrations only in chronological order, then rerun status and schema/application smoke checks.
6. Re-authenticate demo users after permission migrations so session permissions refresh.

## Future authorized commands (not executed)

Run from `apps/api` only after review, backup, and explicit authorization:

```powershell
$line = Get-Content .env.demo-subscriptions.local | Where-Object { $_ -match '^DATABASE_URL=' } | Select-Object -First 1
$url = $line.Substring('DATABASE_URL='.Length).Trim().Trim('"')
$target = $url -replace 'localhost:15432/hrm_demo_subscriptions','127.0.0.1:15432/hrm_demo_subscriptions'
if ($target -notmatch '^postgres(?:ql)?://[^/]+@127\.0\.0\.1:15432/hrm_demo_subscriptions(?:\?.*)?$') { throw 'Refusing unexpected database target' }
$env:DATABASE_URL = $target
pg_dump --host 127.0.0.1 --port 15432 --dbname hrm_demo_subscriptions --schema public --format custom --file .\artifacts\hrm_demo_subscriptions-pre-migration.dump
node scripts/prisma.cjs migrate status
node scripts/prisma.cjs migrate deploy
node scripts/prisma.cjs migrate status
```

Do not substitute `migrate reset`, `db push`, manual SQL, or migration-history edits.
