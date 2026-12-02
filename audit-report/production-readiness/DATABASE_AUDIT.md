# Database and Prisma audit

## Scope and safety

Reviewed `apps/api/prisma/schema.prisma` and all 21 migration directories under `apps/api/prisma/migrations` statically. No database URL was used, no Prisma migration/status command was run, no SQL was executed, and no database was modified. A schema-to-live-database comparison is intentionally unavailable.

## Schema findings

- The active API schema is `apps/api/prisma/schema.prisma` (the repository also contains root `schema.prisma`, `schema_backup.prisma`, and multiple `schema.*backup*.prisma` artifacts). Multiple snapshots create ambiguity about the canonical schema; the API schema is the one used by its Prisma script.
- Schema includes organization ownership in key HRM models and composite organization relations. Examples: `Organization` model line 92; `EmployeeProfile` line 373 and composite keys/indexes around 413-421; `TenantSubscription` line 1006; commerce orders/payments lines 1493/1542.
- Many tenant-owned models include `organizationId` indexes and composite unique keys. Migration `20261122120000_correct_composite_foreign_keys_and_document_index` indicates composite FK/document index corrections were needed recently. This is a positive control but also means migration state/order is material.
- Review indexes against real query plans and data volume. No production EXPLAIN/ANALYZE or database statistics were collected. Unique and FK constraints cannot substitute for query-specific composite indexes.
- Prisma model relations and migration history were reviewed for names/order, but an automated schema-vs-migrations diff was not run because Prisma CLI engine retrieval failed during build and migration diff may require a shadow DB.

## Migration history

21 migration folders are present, from `01_init_hrm_foundation` and `02_add_saas_platform_foundation` through `20261122120000_correct_composite_foreign_keys_and_document_index`. Migration history spans HRM foundation, leave/recruitment/payroll, sessions/attendance, documents/reset tokens, commerce/provisioning, plan management permissions and composite FK corrections.

Static checks cannot establish whether a production database has all migrations applied or whether its checksums match. Earlier recovery/reconciliation documents in the workspace are untracked user artifacts; they are not treated as proof of current database state.

## Risks and recommendations

1. Build a read-only migration manifest and compare schema changes against every migration in an isolated disposable PostgreSQL instance before release. Do not point it at either protected Render database.
2. Use the deployment guide's single migration job before API rollout; never migrate at application startup. Validate migration lock, checksums, and rollback/forward-fix process in staging.
3. Generate and inspect migration SQL from the reviewed source/schema in a disposable database; review destructive operations and backfill locks explicitly.
4. Add an integration test that creates two organizations and proves every tenant-owned API operation cannot read, update, delete, or infer the other tenant's rows.
5. Evaluate FK `onDelete` behavior and retention requirements for payroll, attendance evidence, documents, audit events, subscriptions, and employee offboarding. Avoid cascade deletion of records requiring statutory retention.
6. Test transaction boundaries around employee-limit enforcement, payroll finalization, leave balance updates, payment state transitions, and provisioning outbox processing.
7. Reduce schema snapshot confusion: document the canonical schema and retire/archive stale schema copies only after confirming no operational scripts consume them.

## Safe database status

Unknown. No production or local database was contacted. Database readiness endpoint exists in health module, but its result was not queried. No claim is made about schema drift, production row counts, backup freshness, or migration application state.
