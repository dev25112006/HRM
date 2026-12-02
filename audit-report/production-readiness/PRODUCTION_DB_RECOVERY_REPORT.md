# Production HRM Database Recovery Audit

**Project:** `C:\Users\akash\HRM-db-recovery`  
**Audit date:** 2026-11-27 (Asia/Calcutta)  
**Scope:** Read-only inspection of the Render production database and local Prisma migration history. No production writes were performed.

## Confirmed root cause

Render's `_prisma_migrations` log for `20261117180000_manual_customer_provisioning` records PostgreSQL error `42601`: `syntax error at or near "﻿ALTER"`. The first SQL token contained U+FEFF, a UTF-8 BOM. The error occurred on the first statement, `ALTER TYPE "OrganizationStatus" ...`. This confirms the BOM caused the migration failure and explains `P2022`: the migration never added `User.mustChangePassword`.

The corrected file in commit `25b4a0e` has no UTF-8 BOM. Its first bytes are `ALTER`, and the BOM check returned false.

## Production connection and migration history

The Render CLI authenticated successfully. The production primary `hrm-production-db1` and API service `hrm-api` share the same Render environment. The database was queried through a transaction explicitly set `READ ONLY`; no connection string, password, or token was printed. The backup path `C:\HRM-Backups\hrm-production-pre-recovery-20261123.dump` exists.

There are 22 migration directories locally and 20 migration-history rows in production: 18 unique successful migrations, one rolled-back attempt for attendance-photo migration, and one unresolved failed migration. The attendance-photo migration was later successfully applied. History order reflects actual apply attempts, including retries.

| Migration | Production state |
|---|---|
| `20261117180000_manual_customer_provisioning` | Failed; `finished_at` and `rolled_back_at` are NULL; `applied_steps_count = 0`; error log present |
| `20261118170000_grant_org_admin_vendor_permissions` | No production history row |
| `20261120100000_platform_plan_management_permission` | No production history row |
| `20261122120000_correct_composite_foreign_keys_and_document_index` | No production history row |

The other migration rows are successful except for the earlier rolled-back attempt of `20261115140000_attendance_photo_location`. No migration directory after the four above is currently pending.

### Checksum reconciliation required

Comparing the production checksums with local migration files after normalizing Windows CRLF line endings to LF found mismatches for these already-recorded successful migrations:

- `20261115140000_attendance_photo_location`
- `20261115150000_grant_hr_vendor_permissions`
- `20261116090000_employee_document_management`
- `20261116110000_password_reset_tokens`
- `20261116120000_documents_role_consolidation`
- `20261116130000_hr_manager_document_requirements`
- `20261117120000_link_subscription_price`
- `20261117170000_subscription_billing_flow`

The failed provisioning record also differs from the corrected local file, as expected after removing the BOM. The other successful records match. These eight successful-file mismatches must be reconciled against the exact deployed migration artifact before applying more migrations; this report does not infer why those files differ.

## Schema differences and failed-migration partial execution

The failed migration's expected objects are absent in production:

- Enum values `OrganizationStatus.PENDING_PROVISIONING` and `ProvisioningStatus.AWAITING_ACCOUNT_PROVISIONING`.
- `Organization.email`.
- `User.mustChangePassword` and `User.temporaryPasswordExpiresAt`.
- `ProvisioningRequest.primaryAdminUserId`, its index, and its FK to `User`.
- The migration's `ProvisioningRequest_orderId_fkey`.

The migration ledger says zero completed steps, and the error log shows PostgreSQL rejected the **first** statement. Catalog checks found none of the migration's enum values, columns, index, or FKs. This establishes that no statement from this migration took effect; it is safe to classify this particular attempt as rolled back only after the checksum and dependency issues below are resolved and a production change is explicitly approved.

The required `Organization`, `User`, `ProvisioningRequest`, `CommerceOrder`, `Permission`, `RolePermission`, and other application tables exist. The three later migration directories have not run, so their new platform permission and final index/FK names are expected to be absent.

## Pending-migration prerequisites

- **`20261118170000_grant_org_admin_vendor_permissions`:** `vendors.view` and `vendors.manage` are both absent from `Permission`. The preceding vendor-settings migration is recorded as successful and its `Vendor`/`PlatformSetting` tables exist, but the permission rows its SQL defines are missing. This migration's `INSERT ... SELECT` would silently grant nothing until those permission rows are reconciled. Production currently has zero `Role`, organization-admin, platform-admin, and `RolePermission` rows, so there are no existing role grants to add today.
- **`20261120100000_platform_plan_management_permission`:** creates `platform.plans.manage`; the permission is absent, as expected before this migration. No platform-admin roles exist, so its grant query would currently insert no grants.
- **`20261122120000_correct_composite_foreign_keys_and_document_index`:** all 12 composite FKs named by the migration exist and are validated. Their current delete action is `SET NULL`; the migration changes it to `RESTRICT`. The old `EmployeeDocument` unique index exists under `...documentTypeI`; the expected `...documentT_key` name is absent, so the migration's guarded rename has a valid starting state. No conflict condition was found.

## Data-integrity findings

Production currently has zero rows in `Organization`, `User`, `ProvisioningRequest`, `Role`, and `RolePermission`. All existing composite FKs targeted by the final migration have `convalidated = true`, so PostgreSQL reports them as validated. No table rows are deleted or rewritten by the four pending migration scripts; the final migration changes FK delete behavior and renames an index. The permission-row absence above is a migration dependency/data-state discrepancy that must be fixed through a reviewed migration path, not ignored.

## Recommended safe recovery commands

**Do not run these yet.** First reconcile the eight applied-migration checksum mismatches with the exact deployed artifact, and determine why the vendor permission rows are absent despite the recorded vendor-settings migration. Do not edit an already-applied migration to make its checksum appear to match. If a correction is needed, use a reviewed forward migration.

After those checks are resolved, the following commands are the intended sequence. Run them only after explicit production-write approval, from the verified production migration artifact, with `DATABASE_URL` supplied through the secret manager/environment (never inline or printed):

```powershell
# Read-only preflight
pnpm --filter @hrm/api prisma:migrate:status

# Mark only the proven-no-op failed attempt rolled back
pnpm --filter @hrm/api exec prisma migrate resolve --rolled-back 20261117180000_manual_customer_provisioning

# Apply the corrected failed migration and remaining reviewed migrations
pnpm --filter @hrm/api prisma:migrate:deploy

# Read-only status check
pnpm --filter @hrm/api prisma:migrate:status
```

Stop if the preflight reports unexplained drift, checksum changes, or another failed migration. `migrate resolve` changes Prisma migration metadata; `migrate deploy` changes the production schema/data and is not authorized by this audit.

## Post-migration verification queries

Run these read-only queries after an approved deployment:

```sql
-- Failed migration must have a successful, non-rolled-back row; later migrations must succeed.
SELECT migration_name, started_at, finished_at, rolled_back_at, applied_steps_count
FROM "_prisma_migrations"
WHERE migration_name IN (
  '20261117180000_manual_customer_provisioning',
  '20261118170000_grant_org_admin_vendor_permissions',
  '20261120100000_platform_plan_management_permission',
  '20261122120000_correct_composite_foreign_keys_and_document_index'
)
ORDER BY started_at;

-- Confirm required columns and enum labels.
SELECT table_name, column_name
FROM information_schema.columns
WHERE table_schema = 'public'
  AND ((table_name = 'User' AND column_name IN ('mustChangePassword','temporaryPasswordExpiresAt'))
    OR (table_name = 'Organization' AND column_name = 'email')
    OR (table_name = 'ProvisioningRequest' AND column_name = 'primaryAdminUserId'));
SELECT t.typname AS enum_name, e.enumlabel AS value
FROM pg_type t JOIN pg_enum e ON e.enumtypid = t.oid
WHERE (t.typname = 'OrganizationStatus' AND e.enumlabel = 'PENDING_PROVISIONING')
   OR (t.typname = 'ProvisioningStatus' AND e.enumlabel = 'AWAITING_ACCOUNT_PROVISIONING');

-- Confirm permission rows and role assignments.
SELECT key FROM "Permission"
WHERE key IN ('vendors.view','vendors.manage','platform.plans.manage')
ORDER BY key;
SELECT p.key, count(rp."roleId") AS assigned_roles
FROM "Permission" p LEFT JOIN "RolePermission" rp ON rp."permissionId" = p.id
WHERE p.key IN ('vendors.view','vendors.manage','platform.plans.manage')
GROUP BY p.key ORDER BY p.key;

-- Confirm final document index name and FK validation/actions.
SELECT indexname, indexdef FROM pg_indexes
WHERE schemaname = 'public' AND tablename = 'EmployeeDocument'
  AND indexname = 'EmployeeDocument_organizationId_employeeProfileId_documentT_key';
SELECT conrelid::regclass AS table_name, conname, pg_get_constraintdef(oid), convalidated
FROM pg_constraint
WHERE conname IN (
  'OrganizationMembership_roleId_organizationId_fkey',
  'Department_branchId_organizationId_fkey','Department_headId_organizationId_fkey',
  'Department_parentId_organizationId_fkey','Designation_departmentId_organizationId_fkey',
  'EmployeeProfile_branchId_organizationId_fkey','EmployeeProfile_departmentId_organizationId_fkey',
  'EmployeeProfile_designationId_organizationId_fkey','EmployeeProfile_managerId_organizationId_fkey',
  'EmploymentRecord_departmentId_organizationId_fkey','EmploymentRecord_branchId_organizationId_fkey',
  'EmploymentRecord_designationId_organizationId_fkey'
)
ORDER BY table_name, conname;
```

Also verify the API readiness endpoint and a login query that reads `User.mustChangePassword` after the migration completes.

## Risks and rollback considerations

- The checksum differences are unresolved deployment-history drift. Applying the next migration batch before explaining them could obscure the original source mismatch.
- The vendor grant migration depends on permission rows that are currently missing; its current SQL will not create those rows.
- Migration 22 drops and recreates 13 FKs, changing delete behavior from `SET NULL` to `RESTRICT`. DDL takes locks and can affect concurrent requests; schedule a controlled window and monitor the API.
- The corrected provisioning migration adds columns/enums/indexes/FKs. The failed attempt made no partial changes, but later successful migrations are not automatically reversed by a schema rollback.
- Keep the existing production backup. A database restore is not a rollback procedure for this plan and is explicitly outside scope. If a later migration fails, stop, capture the migration record/error, and reassess before resolving or retrying it.

**Audit outcome:** Read-only audit complete. No production migration, SQL write, password reset, record deletion, or schema change was performed.

