# Attendance Foundation Migration Review

Assessment date: 2026-11-22  
Scope: local schema/migration files only; no database connection made

## Decision

**GO for isolated rehearsal only. NO-GO for production application.**

Prepared the additive migration below to create the missing session and attendance foundation before the existing photo/location migration. Static comparison and dependency checks pass. No PostgreSQL rehearsal was run because an isolated PostgreSQL environment was not available/identified for this task. This report does not establish production readiness.

## New migration

Directory: `apps/api/prisma/migrations/20261115130000_session_attendance_foundation/`  
SQL: `migration.sql`

Lexical order is:

1. `20261115120000_vendor_management_settings`
2. `20261115130000_session_attendance_foundation`
3. `20261115140000_attendance_photo_location`

### SQL effects

- Creates PostgreSQL enums `AttendanceStatus` (`PRESENT`, `LATE`, `ABSENT`, `ON_LEAVE`, `HALF_DAY`, `EARLY_LEAVE`) and `AttendanceSource` (`SELF_SERVICE`, `MANUAL`, `BIOMETRIC`, `IMPORT`, `SYSTEM`).
- Creates `Session` with 9 schema columns, its primary key, 3 indexes, and 2 foreign keys.
- Creates `Shift` with 12 schema columns, its primary key, 3 indexes/unique indexes, and 1 foreign key. The Prisma-generated PostgreSQL definition leaves the `workdays INTEGER[]` column nullable, matching the current schema diff.
- Creates `EmployeeShiftAssignment` with 7 schema columns, its primary key, 4 indexes/unique indexes, and 3 foreign keys.
- Creates the base `AttendanceRecord` with 15 columns, its primary key, 4 indexes/unique indexes, and 4 foreign keys.
- `AttendanceRecord` deliberately omits the 10 photo/location/device columns from this create statement. The immediately following existing migration, `20261115140000_attendance_photo_location`, adds precisely those 10 columns. Including them in the foundation would make that migration fail with duplicate-column errors. Static composition confirms that the base table plus the existing follow-up migration has the same columns as the current Prisma model.
- Adds **14 indexes** and **10 foreign keys** in total. The SQL contains no data inserts, updates, or deletes.

### Foreign keys and referential actions

| Constraint | Reference | On delete |
|---|---|---|
| `Session_userId_fkey` | `User(id)` | CASCADE |
| `Session_organizationId_fkey` | `Organization(id)` | SET NULL |
| `Shift_organizationId_fkey` | `Organization(id)` | CASCADE |
| `EmployeeShiftAssignment_organizationId_fkey` | `Organization(id)` | CASCADE |
| `EmployeeShiftAssignment_employeeProfileId_organizationId_fkey` | `EmployeeProfile(id, organizationId)` | CASCADE |
| `EmployeeShiftAssignment_shiftId_organizationId_fkey` | `Shift(id, organizationId)` | CASCADE |
| `AttendanceRecord_organizationId_fkey` | `Organization(id)` | CASCADE |
| `AttendanceRecord_employeeProfileId_organizationId_fkey` | `EmployeeProfile(id, organizationId)` | CASCADE |
| `AttendanceRecord_shiftId_organizationId_fkey` | `Shift(id, organizationId)` | RESTRICT |
| `AttendanceRecord_correctedById_fkey` | `User(id)` | SET NULL |

All foreign keys use `ON UPDATE CASCADE`, matching Prisma's generated SQL.

## Static validation

| Check | Result |
|---|---|
| Prisma schema validation | PASS: `pnpm --filter @hrm/api prisma:validate` |
| Prisma-generated schema-only DDL comparison | PASS: all 30 expected statements for the two enums, four tables, 14 indexes, and 10 foreign keys are represented in the new migration, excluding the 10 columns intentionally supplied by the next existing migration |
| Four model coverage | PASS: `Session`, `Shift`, `EmployeeShiftAssignment`, `AttendanceRecord` |
| Two enum coverage | PASS: `AttendanceStatus`, `AttendanceSource`, with all labels matching the current schema |
| Index coverage | PASS: 14/14 |
| Foreign-key coverage | PASS: 10/10 |
| Directory ordering | PASS: sorts after vendor settings and before attendance photo/location |
| Existing object collisions | PASS: no earlier migration creates the four tables or two enums; no duplicate table, enum, index, or same-table constraint names found across the 21-directory sequence |
| Table/enum dependency scan | PASS: no unresolved table or enum dependencies across the complete ordered migration SQL sequence |
| `CommerceOutbox` / `TenantSubscription.priceId` | PASS: not touched by this migration; their original migrations remain the source for those objects |
| Database rehearsal | NOT RUN: no isolated database was available/identified; Supabase was not contacted |

After adding this migration, static migration inventory is 21 directories: 59 table creates, 26 enum creates, 207 index statements, and 138 foreign-key constraints. The five migration-only index extras already identified in the migration safety audit remain separate raw-SQL indexes; they are not duplicated by this migration. The 10-column photo migration follows the new base table and resolves the former missing-target dependency.

## Data and cascade risks

- This migration only creates tables, enum types, indexes, and foreign keys; it carries no row data and performs no destructive SQL.
- The cascades are future behavior, not migration-time deletion. Deleting an organization cascades to its shifts, assignments, and attendance records; deleting an employee cascades to assignments and attendance; deleting a shift cascades to assignments but is restricted while attendance rows reference it; deleting a user cascades to sessions. Deleting the optional session organization or attendance correcting user sets those references to null.
- Creating the composite unique indexes enforces one shift name per organization, one assignment per organization/employee/effective date, and one attendance record per organization/employee/date. Existing conflicting data would make index creation fail, but the parent audit found no public HRM tables in the inspected Supabase snapshot. Recheck the target at rehearsal time; do not rely on that historical snapshot for another environment.
- Existing migrations are preserved. This new migration does not use `IF NOT EXISTS` to hide schema drift or simulate a successful migration record.

## Remaining blockers and rehearsal steps

1. Rehearse in a disposable PostgreSQL/Supabase clone with all 21 migration directories in lexical order. Verify the `AttendanceRecord` base table exists before the photo/location migration runs.
2. Confirm the 10 photo/location/device columns are added exactly once by `20261115140000_attendance_photo_location`.
3. Verify all 59 Prisma models, 26 enums, expected indexes, and foreign keys after the full sequence, including the existing commerce and subscription migrations.
4. Check the exact target schema and current backup/recovery state before any production plan. The prior audit found no public HRM objects, but that is not authorization to apply migrations.
5. Keep Prisma migration CLI on the separately configured direct/session connection when it is available. Runtime transaction-pooler connectivity does not constitute production migration verification.

No migration, Supabase query, `db push`, reset, resolve, or migration-history edit was executed. No original migration SQL was changed.

## Final

**GO for isolated rehearsal only.** **NO-GO for production application** until the isolated sequence passes and the separate connection, backup, migration-history, and owner-approval gates are resolved.

