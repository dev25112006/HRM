# Supabase Migration Safety Audit

Assessment date: 2026-11-22  
Mode: strictly read-only

## Decision: NO-GO

Do **not** apply the 20 local migrations yet.

The current Supabase database has no HRM tables or `_prisma_migrations` table in `public`, and no direct/session `DIRECT_URL` is configured for Prisma CLI. The migration files also have a blocking dependency defect: `20261115140000_attendance_photo_location` alters `AttendanceRecord`, but none of the preceding migrations creates that table. The Prisma schema has additional models and enums that no migration creates. Prisma readiness currently reports `CommerceOutbox` and `TenantSubscription.priceId` missing.

The live database is not globally empty. Supabase-managed schemas contain platform tables and migration metadata. Read-only existence probes found no Auth user, Storage object/bucket, Vault secret, or Realtime message rows; these checks are not a substitute for a database backup or full provider recovery review.

No migration, schema write, data write, `db push`, reset, or migration-history edit was performed.

## 1. Environment and migration CLI

- `DIRECT_URL` is absent from root `.env` and from the inspected process environment. `apps/api/prisma/schema.prisma` has `url = env("DATABASE_URL")` but no `directUrl` field.
- `apps/api/scripts/prisma.cjs` loads root `.env` with dotenv and passes its environment to Prisma CLI. Dotenv leaves already-set process variables in place, so a provider/process `DATABASE_URL` would override the file. No `DATABASE_URL` process override was present in the inspected shell.
- NestJS `main.ts` and `ConfigModule.forRoot` also load root `.env` relative to the API working directory. The runtime Prisma Client therefore uses `DATABASE_URL` from that same file unless the process environment supplies an override.
- The runtime URL is the Supabase transaction pooler endpoint on port 6543 and includes Prisma pooler/TLS settings. Its hostname/port were inspected without printing credentials.
- `pnpm --filter @hrm/api prisma:migrate:status` was attempted. Prisma identified the Supabase `postgres` database and `public` schema, then the current attempt stalled before printing migration results and was stopped. The previous completed run recorded in [SUPABASE_DATABASE_AUDIT_REPORT.md](SUPABASE_DATABASE_AUDIT_REPORT.md) reported all 20 local migrations pending. This does not establish a usable migration CLI connection through the correct direct/session endpoint.
- The live read-only catalog query finds no `_prisma_migrations` table in `public`. There is consequently no visible Prisma migration record to inspect for failed/rolled-back rows. Supabase's separate `auth.schema_migrations`, `storage.migrations`, and `realtime.schema_migrations` are platform-owned histories, not the application's Prisma history.

**Conclusion:** Prisma CLI currently resolves `DATABASE_URL`, not `DIRECT_URL`. The user said they will configure `DIRECT_URL`; it was not present during this audit. Do not invent or reuse the transaction-pooler URL as a migration endpoint. After the owner sets the protected root `DIRECT_URL`, wire `directUrl = env("DIRECT_URL")` in the Prisma datasource and re-run read-only status/catalog checks.

## 2. Live Supabase catalog and data-preservation findings

Prisma read-only SQL identified database `postgres`, schema `public`, PostgreSQL `17.12`. Provider identity was verified from sanitized configured host metadata as Supabase.

### `public` schema

- Base tables: **0**.
- Indexes: **0**.
- Constraints: **0**.
- Enum types: **0** (read from `pg_type`/`pg_namespace`).
- `_prisma_migrations`: **absent**.
- `CommerceOutbox`: **absent**.
- `TenantSubscription`: **absent**; therefore `TenantSubscription.priceId` is also absent.
- All 59 tables declared by the current Prisma schema are absent from `public` at the time of the audit. No customer rows in those absent HRM tables can be preserved from this schema.

### Other visible non-system schemas

Catalog inventory found Supabase-managed objects outside `public`:

- `auth`: audit/OAuth/identity/MFA/session/user/SSO/WebAuthn tables and `schema_migrations`.
- `realtime`: `messages`, `schema_migrations`, and `subscription`.
- `storage`: buckets, objects, multipart upload, lifecycle, analytics/vector tables, and `migrations`.
- `vault`: `secrets` table and `decrypted_secrets` view.
- `extensions`: `pg_stat_statements` and `pg_stat_statements_info` views.
- Other schemas include `graphql`, `graphql_public`, `pgbouncer`, `pg_catalog`, and `information_schema`.

Existence-only checks returned false for rows in `auth.users`, `storage.objects`, `storage.buckets`, `vault.secrets`, and `realtime.messages`. Catalog estimates show rows in Supabase's own Auth, Storage, and Realtime migration metadata tables. The migration SQL uses unqualified object names and the Prisma datasource defaults to `public`; the reviewed statements do not target these Supabase-managed schemas. Preserve them regardless.

## 3. Local migration inventory and structural comparison

All **20** migration directories were inspected; each contains one `migration.sql`. Static inventory: **55 unique table creates, 24 unique enum creates, 193 index statements, and 128 foreign-key constraints**. No duplicate table or enum creates were found.

A schema-only Prisma diff (no database connection) expects **59 tables, 26 enums, 202 indexes, and 138 foreign keys**. Missing from migration SQL:

- Tables: `Session`, `Shift`, `EmployeeShiftAssignment`, `AttendanceRecord`.
- Enums: `AttendanceStatus`, `AttendanceSource`.
- Indexes: 14 indexes belonging to those four missing models.
- Foreign keys: 10 relationships belonging to those missing models.

The generated-vs-SQL index name comparison has one identifier-length difference for the EmployeeDocument unique index; PostgreSQL truncates long identifiers, so it is not treated as a separate missing index. Five additional indexes in migration SQL are not represented as ordinary Prisma schema indexes: three intentional partial unique indexes (`Role_platform_key_unique`, `Vendor_org_name_category_active_key`, `CommerceOrder_one_pending_subscription_per_org`) and two additional indexes (`TenantSubscription_priceId_idx`, `ProvisioningRequest_primaryAdminUserId_idx`). Review and document these raw-SQL indexes as intentional schema extras.

### Ordered effects of all local migrations

| # | Migration | Main effects |
|---:|---|---|
| 1 | `01_init_hrm_foundation` | Creates 12 identity/organization/role/employee/audit tables and 5 enums; adds indexes and foreign keys. Does not create `Session`. |
| 2 | `02_add_saas_platform_foundation` | Creates `OrganizationInvitation`, `PublicDemoRequest`, `SubscriptionPlan`, `TenantSubscription`; 3 enums, indexes, FKs. |
| 3 | `20261030170247_add_platform_invitation_foundation` | Creates `PlatformInvitation`, indexes, and FKs. |
| 4 | `20261104230600_add_leave_management_models` | Creates 6 leave tables and 4 leave enums, indexes, and FKs. |
| 5 | `20261105000000_add_recruitment_payroll_models` | Creates 13 recruitment/payroll/salary tables and 3 enums; seeds permissions/role grants. |
| 6 | `20261105010000_seed_leave_permissions` | Inserts leave permission/role-grant rows. |
| 7 | `20261115090000_add_provisioning_idempotency` | Creates `ProvisioningRequest` and `ProvisioningStatus`, index, and FK. |
| 8 | `20261115103000_paid_onboarding_commerce` | Adds `SubscriptionPlan.entitlements`/`productId` and `TenantSubscription.entitlements`; creates 9 commerce tables, including `CommerceOutbox`, plus 4 enums, indexes, and FKs. |
| 9 | `20261115120000_vendor_management_settings` | Creates `Vendor` and `PlatformSetting`, `VendorStatus`, indexes/FKs, and seed rows. |
| 10 | `20261115140000_attendance_photo_location` | Adds 10 photo/location/device columns to `AttendanceRecord`; **fails because no prior migration creates `AttendanceRecord`**. |
| 11 | `20261115150000_grant_hr_vendor_permissions` | Inserts role-grant rows. |
| 12 | `20261116090000_employee_document_management` | Creates 5 document tables and 2 enums; indexes/FKs and permission/grant seed rows. |
| 13 | `20261116110000_password_reset_tokens` | Creates `PasswordResetToken`, indexes, and FK. |
| 14 | `20261116120000_documents_role_consolidation` | Inserts permission/grant rows. |
| 15 | `20261116130000_hr_manager_document_requirements` | Inserts role-grant rows. |
| 16 | `20261117120000_link_subscription_price` | Adds nullable `TenantSubscription.priceId`, index, and FK to `PlanPrice`; depends on migrations 2 and 8. |
| 17 | `20261117170000_subscription_billing_flow` | Creates `TenantSubscriptionEvent` and its enum, indexes/FKs; inserts permissions, products, and plans. |
| 18 | `20261117180000_manual_customer_provisioning` | Adds enum values; adds `Organization.email`, `User.mustChangePassword`, `User.temporaryPasswordExpiresAt`, and `ProvisioningRequest.primaryAdminUserId`; adds its index/FKs. |
| 19 | `20261118170000_grant_org_admin_vendor_permissions` | Inserts role-grant rows. |
| 20 | `20261120100000_platform_plan_management_permission` | Inserts permission and role-grant rows. |

The 10 migration files containing inserts use `ON CONFLICT ... DO NOTHING`. Static inspection found no `DROP TABLE/COLUMN/TYPE/INDEX/CONSTRAINT`, `TRUNCATE`, `DELETE FROM`, or `UPDATE` statements. Many foreign keys specify `ON DELETE CASCADE`; those do not delete rows while installing the constraints but affect later application deletes and must be considered in future data operations.

The dependency scan found no duplicate create or unresolved foreign-key dependency in the migration order except the missing `AttendanceRecord` target in migration 10. Migration 16's `priceId` change is ordered after `TenantSubscription` and `PlanPrice` creation. Since migration 10 stops the sequence, migration 16 cannot be reached in a normal ordered deploy until migration 10 is repaired.

## 4. Commerce readiness objects

- `CommerceOutbox` is first created by migration 8, `20261115103000_paid_onboarding_commerce`. It is absent in the live `public` schema now because that migration is not recorded/applied there.
- `TenantSubscription` is created by migration 2. `PlanPrice` is created by migration 8. Migration 16 adds `priceId`, its index, and its FK. The live column is absent because the public schema currently has no application tables and the migration history is absent.
- If the sequence ran without a repair, the first nine migrations could create their objects and seed rows, then migration 10 would stop on missing `AttendanceRecord`. Migration 16 would not be reached. Do not mark any migration applied or resolved to bypass this.

## 5. Data loss and conflict assessment

- No HRM table, index, constraint, or enum currently exists in `public`, so this audit found no public-schema table-name conflict with the initial migration creates.
- The database is **not globally empty**: Supabase-owned system schemas and internal migration metadata exist. Existence checks found no rows in the sampled Auth/Storage/Vault/Realtime user-data tables, but that does not authorize deleting or replacing the database.
- Reviewed SQL is additive/create-oriented plus idempotent seed inserts; no migration-time destructive SQL was found. Still, the migrations have no rollback SQL, and a partially applied sequence can leave substantial `public` schema state. The initial foundation also establishes cascades that affect future data deletion semantics.
- Full external storage, backups/PITR status, and any data outside the inspected database tables were not audited. Treat the database and associated Supabase resources as data-bearing until the owner confirms recovery coverage.

## 6. Ordered safe execution plan (proposed, not executed)

1. **Connection setup:** obtain the project's direct or session-pooler URL from Supabase; put it in protected root `.env` as `DIRECT_URL`. Keep runtime `DATABASE_URL` on the transaction pooler. Add `directUrl = env("DIRECT_URL")` to the Prisma datasource, then confirm CLI selection without printing either URL.
2. **Baseline read-only check:** run Prisma schema validation and `migrate status` through `DIRECT_URL`; query `public` catalogs and `_prisma_migrations` again. Confirm no concurrent deployment or operator has changed the database since this snapshot.
3. **Repair the migration graph:** prepare a new additive migration ordered after `20261115120000_vendor_management_settings` and before `20261115140000_attendance_photo_location`. It must create `Session`, `Shift`, `EmployeeShiftAssignment`, `AttendanceRecord`, `AttendanceStatus`, `AttendanceSource`, the 14 schema indexes, and 10 foreign keys exactly as required by `schema.prisma`. Do not rewrite the historical photo/location migration. Review columns, defaults, unique constraints, and cascade behavior against the schema.
4. **Isolated rehearsal:** restore a fresh, isolated Supabase/PostgreSQL database and run the full ordered set (including the new prerequisite migration) there. Confirm every migration completes, `CommerceOutbox` is created at step 8, `priceId` is added at step 16, all 59 model tables/26 enums/indexes/FKs match the schema, and readiness becomes true. Seed rows should remain conflict-safe.
5. **Recovery gate:** before any production execution, have the database owner verify a current recoverable backup/PITR point and a tested restoration path for the database and any associated storage. Preserve Supabase-managed schemas and services.
6. **Approval and controlled application:** obtain explicit database-owner approval for the exact reviewed SQL/order and a maintenance window. Only then apply with the approved direct/session migration endpoint. Stop at the first error; do not continue, edit history, or use `migrate resolve` as a shortcut.
7. **Post-apply verification:** read `_prisma_migrations`, confirm every migration is finished with no failed/rolled-back records, re-run catalog comparison and `/health/readiness`, and validate key HRM reads before routing normal traffic.

### Rollback considerations

There is no safe automatic down-migration sequence in these files. If a migration fails, stop and inspect the exact recorded migration and catalog effects. Prefer a reviewed forward repair; use point-in-time restore only under DBA approval after accounting for writes made since the backup. Never reset, drop, or restore over Supabase system schemas based solely on this static audit. The expected first failure at migration 10 occurs after earlier migrations may already have committed, so assume partial application unless proven otherwise.

## Final conclusion

**NO-GO.** Before applying anything, resolve the missing direct/session `DIRECT_URL` and wire it for Prisma CLI, repair the migration ordering gap by adding the missing `Session`/attendance foundation before migration 10, rehearse all migrations on an isolated restore, verify backup/recovery, and obtain database-owner approval. `CommerceOutbox` and `TenantSubscription.priceId` are downstream effects of pending migrations, not isolated fixes to apply manually.

