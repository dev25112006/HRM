# PeoplePilot Prisma Relation and Migration Readiness Report

Date: 2026-11-30

## Scope and outcome

The 16 Prisma relation-definition errors were corrected in `apps/api/prisma/schema.prisma`. Prisma validation now passes, the API TypeScript check passes, and the relevant employee-experience and employee-AI tests pass.

The three requested migrations were **not applied**. A read-only Prisma migration-status check confirmed that all three remain pending on the permitted local demo database.

## Root cause of all 16 errors

The employee-experience models correctly pointed their organization foreign keys at `Organization` through unnamed relations, but `Organization` also contained eight duplicate inverse fields using relation names that actually belong to `User` audit/actor relations. Separately, the eight named relations from employee-experience models to `User` had no matching inverse fields on `User`.

The errors were:

| Prisma error source | Relation | Correction |
|---|---|---|
| `Organization.trainingProgramsCreated` | `TrainingProgramCreatedBy` | Removed the incorrectly named field from `Organization`; added the inverse to `User` |
| `Organization.trainingEnrollmentsAssigned` | `TrainingEnrollmentAssignedBy` | Same |
| `Organization.supportTicketsAssigned` | `SupportTicketAssignee` | Same |
| `Organization.supportTicketCommentsAuthored` | `SupportTicketCommentAuthor` | Same |
| `Organization.supportTicketAttachmentsUploaded` | `SupportTicketAttachmentUploader` | Same |
| `Organization.hrAssetsCreated` | `HrAssetCreatedBy` | Same |
| `Organization.hrAssetAssignmentsMade` | `HrAssetAssignmentAssignedBy` | Same |
| `Organization.assetRequestsResolved` | `AssetRequestResolvedBy` | Same |
| `TrainingProgram.createdBy` | `User` inverse missing | Added `User.trainingProgramsCreated` |
| `TrainingEnrollment.assignedBy` | `User` inverse missing | Added `User.trainingEnrollmentsAssigned` |
| `SupportTicket.assignee` | `User` inverse missing | Added `User.supportTicketsAssigned` |
| `SupportTicketComment.author` | `User` inverse missing | Added `User.supportTicketCommentsAuthored` |
| `SupportTicketAttachment.uploadedBy` | `User` inverse missing | Added `User.supportTicketAttachmentsUploaded` |
| `HrAsset.createdBy` | `User` inverse missing | Added `User.hrAssetsCreated` |
| `HrAssetAssignment.assignedBy` | `User` inverse missing | Added `User.hrAssetAssignmentsMade` |
| `AssetRequest.resolvedBy` | `User` inverse missing | Added `User.assetRequestsResolved` |

These corrections preserve the existing model names, scalar fields, composite tenant foreign keys, optionality, and `onDelete`/`onUpdate` behavior. No model or field was removed.

## Files inspected and changed

Inspected:

- `PEOPLEPILOT_EMPLOYEE_MODULES_INTEGRATION_REPORT.md`
- `apps/api/prisma/schema.prisma`
- `apps/api/prisma/migrations/20261130110000_public_recruitment/migration.sql`
- `apps/api/prisma/migrations/20261130130000_employee_experience_modules/migration.sql`
- `apps/api/prisma/migrations/20261130150000_asset_return_condition/migration.sql`
- `apps/api/prisma/migrations/migration_lock.toml`
- `apps/api/scripts/prisma.cjs`
- `apps/api/.env.demo-subscriptions.local` (read only; credentials not reproduced here)

Changed for this task:

- `apps/api/prisma/schema.prisma`: corrected the eight `User` inverse relations and removed the eight incorrectly named duplicate fields from `Organization`.
- This report.

The repository was already dirty before this task and the schema already contained broader pending employee/recruitment/subscription changes. Prisma formatting also normalized whitespace across the schema. Those pre-existing semantic changes were not removed or rewritten.

## Validation and tests

Commands executed:

```text
node scripts/prisma.cjs format
node scripts/prisma.cjs validate
pnpm --filter @hrm/api typecheck
pnpm --filter @hrm/api exec jest src/employee-experience/employee-experience.service.spec.ts src/ai/employee-ai.controller.spec.ts --runInBand
```

Results:

- Prisma format: passed.
- Prisma schema validation: passed (`The schema at prisma\schema.prisma is valid`).
- Backend TypeScript: passed (`tsc -p tsconfig.build.json --noEmit`).
- Tests: passed, 2 suites and 6 tests.

No migration, reset, `db push`, table drop, truncate, volume deletion, or migration-history edit was executed.

## Migration dependency analysis

### `20261130110000_public_recruitment`

Creates the public recruitment status/event enums and public recruitment fields/table. Its organization and job-opening foreign keys use cascading referential actions. It is chronologically first and does not depend on the employee-experience tables introduced by the next migration.

### `20261130130000_employee_experience_modules`

Creates `TrainingProgram`, `TrainingEnrollment`, `SupportTicket`, `SupportTicketComment`, `SupportTicketAttachment`, `HrAsset`, `HrAssetAssignment`, and `AssetRequest`, together with their permissions, indexes, and tenant-scoped composite foreign keys. The corrected Prisma relations match these table relationships; the existing schema-side delete behavior remains unchanged.

### `20261130150000_asset_return_condition`

Depends on `AssetRequest` from the employee-experience migration. It adds nullable `AssetRequest.returnCondition` and a check constraint allowing `NEW`, `GOOD`, `FAIR`, `DAMAGED`, or `NULL`. It preserves existing rows because the new column is nullable and does not rewrite existing data.

Therefore the migrations must be applied in chronological order. The third migration must not be applied before the second.

## Database safety verification

The only database target inspected was positively pinned to:

```text
Host: 127.0.0.1
Port: 15432
Database: hrm_demo_subscriptions
Schema: public
```

The environment URL was read from `.env.demo-subscriptions.local`, its dotenv quote wrapper was removed in memory, and the host was pinned to `127.0.0.1` before running status. Prisma reported the database and schema above.

No connection to `hrm_dev`, production, or another organization database was made.

Migration status result:

```text
31 migrations found in prisma/migrations
Following migrations have not yet been applied:
20261130110000_public_recruitment
20261130130000_employee_experience_modules
20261130150000_asset_return_condition
```

The status command returned exit code 1 because pending migrations exist; this is the expected Prisma status result for an unapplied migration chain, not evidence of a partial application.

## Recovery approach before separately authorized application

Before applying any migration, create and retain a logical PostgreSQL backup of the permitted database, for example:

```powershell
pg_dump --host 127.0.0.1 --port 15432 --dbname hrm_demo_subscriptions --schema public --format custom --file .\artifacts\hrm_demo_subscriptions-pre-employee-modules.dump
```

Verify the dump exists and is readable before deployment. Recovery should be performed by restoring that backup to a separately verified database or by following the team’s approved PostgreSQL restore procedure. Do not use `prisma migrate reset` as recovery.

## Remaining blockers

- All three migrations remain pending by explicit instruction; they require separate authorization before application.
- The working tree contained substantial pre-existing schema changes. A reviewer should inspect the full schema diff before deployment, especially the unrelated semantic changes already present before this relation correction.
- No live application/browser verification was part of this Prisma-only task.

## Exact next commands for separately authorized application

Run from `apps/api`, after the backup and an independent review of the schema/migration diff. The safety guard refuses any target other than the permitted local demo database:

```powershell
$line = Get-Content .env.demo-subscriptions.local | Where-Object { $_ -match '^DATABASE_URL=' } | Select-Object -First 1
$url = $line.Substring('DATABASE_URL='.Length).Trim().Trim('"')
$target = $url -replace 'localhost:15432/hrm_demo_subscriptions','127.0.0.1:15432/hrm_demo_subscriptions'
if ($target -notmatch '^postgres(?:ql)?://[^/]+@127\.0\.0\.1:15432/hrm_demo_subscriptions(?:\?.*)?$') { throw 'Refusing: unexpected database target' }
$env:DATABASE_URL = $target
node scripts/prisma.cjs validate
node scripts/prisma.cjs migrate status
node scripts/prisma.cjs migrate deploy
node scripts/prisma.cjs migrate status
```

`migrate deploy` applies pending migrations in migration-directory order. Do not substitute `migrate reset`, `db push`, or a manually edited migration history.
