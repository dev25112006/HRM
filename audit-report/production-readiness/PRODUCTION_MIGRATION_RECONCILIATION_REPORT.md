# Production Migration Reconciliation Report

**Project:** `C:\Users\akash\HRM-db-recovery`  
**Audit date:** 2026-11-27 (Asia/Calcutta)  
**Production target:** Render `hrm-api` / `hrm-production-db1` (PostgreSQL 18.7)  
**Scope:** Read-only production investigation, source history comparison, and SQL-only simulation against a disposable local restore. No production writes, resolution, checksum edits, password resets, or backup modifications were performed.

## Executive findings

1. The eight apparent checksum mismatches are **line-ending differences only**. Every production checksum equals the current Windows checkout's raw CRLF checksum. Each LF-normalized checksum equals the unchanged Git version from commit `3e34316` and the staging tree. No SQL text changes or encoding/BOM differences were found in these eight files.
2. The previous report's claim that `vendors.view` and `vendors.manage` were missing was incorrect. Both definitions exist in production and in the restored backup. The prior query returned zero role assignments, not zero permission definitions. There are currently no `Role` or `RolePermission` rows, so grant migrations naturally select no roles.
3. No forward permission-definition migration is justified.
4. The 13 SQL files remaining in the backup state applied cleanly, in timestamp order, to a disposable PostgreSQL 18.7 restore. Prisma's schema diff against the resulting database was empty. I did not run `prisma migrate resolve`; the restored `_prisma_migrations` failure record remains untouched, so the test validates SQL and schema effects, not Prisma ledger recovery.
5. No production changes were made. The final production sequence below is conditional on your explicit approval.

## A. Eight checksum investigations

### Method and canonical source

Production checksums were read from `_prisma_migrations` in explicit `READ ONLY` transactions. Local file hashes were calculated both as checked-out bytes and after CRLF-to-LF normalization. Git blob IDs for the original migration version, current branch, and `origin/staging` were compared for all eight paths; all are identical. Each file has one content version in reachable Git history, introduced by commit `3e34316` (`feat: expand HRM platform modules and workflows`). The files contain no UTF-8 BOM.

The Windows checkout has `core.autocrlf=true` and these files contain CRLF line endings. Git stores their contents with LF. The full Prisma SHA-256 checksum therefore changes when the same SQL is read from those two byte representations. The SQL text is otherwise identical.

| Migration | Production checksum | Current local raw CRLF checksum | Historical Git / staging LF checksum |
|---|---|---|---|
| `20261115140000_attendance_photo_location` | `b199899f3d355166f6e24f25e44c4bfa6b29af003fdcd2e9237a95dfd48f1da2` (successful retry) | `b199899f3d355166f6e24f25e44c4bfa6b29af003fdcd2e9237a95dfd48f1da2` | `46124580f8ea0f07899d8986c664572f323cef59223debeb21a998ba6d2448ee` |
| `20261115150000_grant_hr_vendor_permissions` | `bf7977fd2a9379981823d5016f0091a1f8d2974a52ebcdc5bed9494332757ca0` | `bf7977fd2a9379981823d5016f0091a1f8d2974a52ebcdc5bed9494332757ca0` | `cef175e6029dd80589dcf031a13c694cbd92e210e6dd78f1a048036af8bfb014` |
| `20261116090000_employee_document_management` | `7460774f824d385f8287414e87c606089ed26638895bf35b04517f3e5a2ac676` | `7460774f824d385f8287414e87c606089ed26638895bf35b04517f3e5a2ac676` | `f6b45662c3e4bcf6ebfd2eb3ad854ba2fd66568d1bd67bbb90209bcbe3e90d6f` |
| `20261116110000_password_reset_tokens` | `d84f92b9dbdb627b241df789760ed38951ac866dd5fa7867a46b56c7c23f50e3` | `d84f92b9dbdb627b241df789760ed38951ac866dd5fa7867a46b56c7c23f50e3` | `a27585401c657eb574d28d46ccdc6bab1967cc1c0940c7cde8110d258a91927a` |
| `20261116120000_documents_role_consolidation` | `8b70634524674bb3b36f63a9acec45071996305d1664b390010cb6eaf46b9e16` | `8b70634524674bb3b36f63a9acec45071996305d1664b390010cb6eaf46b9e16` | `b700cd186a7961befe5796cefbbcd35963ca721d25c410fa2d144ea802dad114` |
| `20261116130000_hr_manager_document_requirements` | `1c03e6a6defe54ab348273bfd84a2128d912d24f60a8b03da47d3236e92f0c12` | `1c03e6a6defe54ab348273bfd84a2128d912d24f60a8b03da47d3236e92f0c12` | `33dcea1259b2034d79e1ceab040305339478fe76f39a3b79617cd270b90e3d3f` |
| `20261117120000_link_subscription_price` | `e5db4cfe9b6de31f823097cd309844920381d94852dbd603c2d2965d454c3665` | `e5db4cfe9b6de31f823097cd309844920381d94852dbd603c2d2965d454c3665` | `24d1cd6ecab00c4db21598deecdf79042258f452bf6b20c1680adf58f11f73aa` |
| `20261117170000_subscription_billing_flow` | `292bed862d8e6a9daa64f44036a85f760e09fc3cb2359e5dc1aecf5252324082` | `292bed862d8e6a9daa64f44036a85f760e09fc3cb2359e5dc1aecf5252324082` | `b672ad8bfed726e9527749b85ca9fdc7a77fe1fa0e4f2f017834234badfc7c3b` |

For `20261115140000_attendance_photo_location`, production has two records: the earlier failed attempt used checksum `46124580f8ea0f07899d8986c664572f323cef59223debeb21a998ba6d2448ee` (the Git LF version), and the successful retry used the CRLF checksum shown in the table. This independently demonstrates a byte-ending change between attempts with unchanged SQL.

### Git, PR, staging, and Render evidence

- The reachable Git history shows each of the eight files added in `3e34316`; `git log --follow` shows no later content revision for these files. Git's cleaned worktree blob IDs match the introduction commit, current branch, and `origin/staging` for every file.
- Merge PR #2 is `065f7e8` (`production-db-recovery`); its migration-tree changes add the session/attendance foundation plus later migrations and carry the original provisioning migration. It does not change these eight files.
- Merge PR #3 is `8dae5ff` (`fix/manual-provisioning-migration-encoding`); it removes the BOM from `20261117180000_manual_customer_provisioning`. It does not change these eight files.
- Render's deployment metadata identifies `065f7e8` as the Nov 23 deploy and `8dae5ff` as the current live source commit. The corresponding Git trees contain the unchanged LF versions. Direct file inspection on the running Render instance was unavailable: SSH ended at host-key verification, so the built artifact bytes themselves were not retrieved. GitHub CLI PR detail access also returned HTTP 401; PR conclusions above use local merge commits and tree diffs.
- The later migration attempt times (Nov 23 at 16:22 UTC) have CRLF hashes identical to this Windows checkout. **Inference:** the migrations were likely applied from a Windows checkout or another CRLF-producing package, rather than the LF Git tree. `_prisma_migrations` records the SQL hash, not the client OS, so the exact execution mechanism is not proven.

**Canonical artifact:** the Git-tracked LF files from `3e34316`, unchanged in `origin/staging` and the Render source commit, are canonical. Keep those files and all existing production checksums unchanged. Prisma ORM 6 documentation says `migrate deploy` warns about changed applied migrations and continues with pending ones; this makes the expected line-ending-only warnings explainable, not a reason to rewrite history. See [Prisma v6 migration histories](https://www.prisma.io/docs/orm/v6/prisma-migrate/understanding-prisma-migrate/migration-histories) and [Prisma v6 development and production workflows](https://www.prisma.io/docs/orm/v6/prisma-migrate/workflows/development-and-production).

## B. Vendor permissions

### Definitions and schema

The original definitions are in `20261115120000_vendor_management_settings/migration.sql`. It inserts eight permission definitions with `ON CONFLICT ("key") DO NOTHING`, including:

- `vendors.view` — “View vendors”, module `vendors`, action `view`.
- `vendors.manage` — “Manage vendors”, module `vendors`, action `manage`.

`Permission.key` is non-null and unique; `Permission.id` is the primary key. `RolePermission` has composite primary key (`roleId`, `permissionId`) and cascading FKs to `Role` and `Permission`.

### Production and backup evidence

The production `20261115120000_vendor_management_settings` record is successful (`finished_at` set, no error log, one migration step). Production currently has 41 permission definitions, including both vendor keys, and zero `Role` / `RolePermission` rows. The restored Nov 23 backup also contains both definitions (its baseline has 32 permission rows) and zero role references. The fixed ID used by `20261120100000_platform_plan_management_permission` is not already used, and the key `platform.plans.manage` is absent before that migration in both production and the backup.

Therefore the vendor permission definitions are not missing. The previous recovery report's error came from interpreting `assigned_role_count = 0` as a missing permission row; that value was a count of role references. No permission audit entries or role references were present, consistent with the empty role tables. No forward migration to recreate the vendor definitions is needed.

**Untracked candidate discovered during this audit:** pps/api/prisma/migrations/20261127120000_reconcile_vendor_permission_seed/migration.sql is present in the working tree but is not tracked and is absent from the staging/Render commit. Its comment says the definitions are missing; that premise is contradicted by production and backup queries. It was not part of the 13-script simulation. I did not create, edit, or delete it. Do not run migrate deploy from a working tree containing this file unless it is reviewed and intentionally included: Prisma would treat it as a new migration. It is not needed for this recovery.

`20261118170000_grant_org_admin_vendor_permissions` will add no rows while there are no organization-admin roles. This is harmless for the current empty database. The manual provisioning service creates an organization-admin role and assigns all existing non-platform permissions, including these vendor definitions, when a future tenant is provisioned.

## C. Remaining migration review and order

The production database is at PostgreSQL 18.7. The production catalog has the expected prerequisite tables and types for the failed migration; its own objects are absent. The local restored backup also has the baseline tables needed by the sequence.

1. **`20261117180000_manual_customer_provisioning`** — adds `PENDING_PROVISIONING` and `AWAITING_ACCOUNT_PROVISIONING`, `Organization.email`, the two `User` columns, `ProvisioningRequest.primaryAdminUserId`, its index and FK, and the order FK. Production's logged BOM syntax error was on the first statement, with zero steps; those objects were absent. The corrected no-BOM SQL applies cleanly in the local simulation.
2. **`20261118170000_grant_org_admin_vendor_permissions`** — inserts vendor permission references for tenant-scoped `org_admin` roles. It depends on the existing vendor definitions, `RolePermission` composite key, and `Role.scope`/`organizationId`/`key` columns. All exist; there are no current org-admin roles to grant.
3. **`20261120100000_platform_plan_management_permission`** — transactionally inserts `platform.plans.manage` and grants it to platform-admin roles. No collision exists for its fixed ID or key. There are currently no platform-admin roles, so only the definition row is inserted.
4. **`20261122120000_correct_composite_foreign_keys_and_document_index`** — replaces 12 validated composite FKs, changing delete behavior from `SET NULL` to `RESTRICT`, then renames the old EmployeeDocument unique index to the expected Prisma name. Production has all 12 old constraints validated and the old index name only. The rename guard has no both-indexes conflict. The local simulation produced all 12 new validated FKs and the expected index name.

The order is the lexical/timestamp migration order above. No separate vendor-permission forward migration is in the sequence.

## D. Local recovery simulation

- The supplied dump was mounted into a new, disposable PostgreSQL 18.7 container as read-only. It was restored into a new `hrm_recovery_sim` database; the existing PostgreSQL service, other local containers, source dump, and production were not modified.
- The backup contains nine successful migration records and one failed `20261115140000_attendance_photo_location` record. Its failure log says `AttendanceRecord` did not exist; the photo-column query found none of its ten columns, so that failed attempt had no partial schema effects. The missing predecessor is `20261115130000_session_attendance_foundation`, which creates `AttendanceRecord`.
- To honor the prohibition on migration resolution, I did **not** run `prisma migrate resolve` on the backup copy. I applied the 13 SQL files not successfully applied in that snapshot directly, in order, with `psql -v ON_ERROR_STOP=1`: `151300`, `151400`, `151500`, `160900`, `161100`, `161200`, `161300`, `171200`, `171700`, `171800`, `181700`, `201000`, and `221200`. All 13 completed successfully. The failed attendance ledger row remains unchanged in that local test database.
- Prisma 6.19.3 `migrate diff --from-url ... --to-schema-datamodel prisma/schema.prisma --script` reported an empty migration after those SQL files.
- Read-only catalog checks confirmed the required provisioning columns and enum values; `Session`, `Shift`, `EmployeeShiftAssignment`, `Vendor`, `PlatformSetting`, and `ProvisioningRequest` tables; vendor and platform permission definitions; the new provisioning index; the renamed EmployeeDocument index; the two provisioning FKs; and all 12 composite FKs with `convalidated = true` and `ON DELETE RESTRICT`.
- The restored data had zero organizations, users, roles, and role-permission links. Vendor permission definitions were present before simulation and remained present; final permission definitions included `platform.plans.manage`. No role grants were expected because the backup has no roles.

**Simulation limit:** SQL application and final Prisma schema were verified, but the production-style Prisma ledger path was intentionally not run because the restored history contains a failed row and migration resolution was prohibited. The local ledger was not edited.

## E. Conditional production execution sequence

No production command below was run. After explicit production-write approval and a fresh backup, use the canonical Git/Render artifact and follow this order:

1. Run the read-only `prisma migrate status`; record the expected checksum warnings for the eight line-ending-only differences.
2. Reconfirm the failed `20261117180000_manual_customer_provisioning` objects remain absent and `applied_steps_count` is zero. The previous audit already verified this; repeat immediately before any write.
3. In an approved maintenance window, mark **only** that failed attempt rolled back, because the logged error was the first statement and catalog verification found no partial effects:

   ```powershell
   pnpm --filter @hrm/api exec prisma migrate resolve --rolled-back 20261117180000_manual_customer_provisioning
   ```

4. Apply the corrected failed migration and three later migrations from the verified deployed source. Do not run `migrate deploy` from the current working tree while the untracked `20261127120000_reconcile_vendor_permission_seed` file is present; use the reviewed staging artifact that excludes it:

   ```powershell
   pnpm --filter @hrm/api prisma:migrate:deploy
   ```

5. Review the migration result, verify the four target migration records, columns, enum values, vendor/platform permission rows, 12 composite FKs, and renamed index with the read-only queries from `PRODUCTION_DB_RECOVERY_REPORT.md`. Check API readiness and the login path that reads `User.mustChangePassword`.

Do not change any historical SQL file or `_prisma_migrations.checksum`. Stop if the warning list contains anything beyond the eight known LF/CRLF differences, any schema precondition differs from this audit, or any migration fails.

## Remaining risks

- Running Prisma from Git LF will continue to report the eight applied migrations as changed relative to their recorded CRLF hashes. This is expected and should remain visible; the hashes must not be rewritten.
- The Render source commit is known, but the deployed filesystem could not be inspected through SSH. If exact runtime artifact bytes are a required gate, resolve Render host-key access and compare them before production execution.
- The local simulation intentionally left a failed migration history row, so it did not prove `migrate deploy` ledger recovery behavior. It did prove every pending SQL script applies cleanly to the backup schema and ends at the current Prisma model.
- The final FK migration changes deletion semantics to `RESTRICT` and takes DDL locks. Production has no organization/user rows now, but a fresh backup and controlled window remain prudent.
- The backup is dated Nov 23. Take a fresh backup before any later approved production write.

**Outcome:** Read-only production investigation and local SQL simulation completed. No production writes, migration resolution, checksum changes, password resets, or source migration edits were made.

