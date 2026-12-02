# Workstream D: Database, Migrations, Backups and Storage

Date: 2026-11-19  
Status: Prisma schema validation and focused storage tests passed. Migration replay, backup verification, restore testing, and durable provider storage are **BLOCKED** because no isolated disposable database or provider credentials are configured. No production service was accessed. No database connection, migration, seed, reset, delete, or restore was run.

## Schema and migration findings

- Prisma schema at `apps/api/prisma/schema.prisma` validated successfully with Prisma 6.19.3. The datasource is PostgreSQL and uses `DATABASE_URL`.
- There are 19 active migration directories, all with `migration.sql`, and `migration_lock.toml` specifies PostgreSQL. The two initial numbered migrations sort before subsequent timestamped migrations; later migrations sort chronologically by their names. Prisma migration ordering is lexicographic, so do not rename or reorder deployed migration directories.
- Static SQL inspection counted 194 `CREATE INDEX` statements and 119 foreign-key constraint statements. It found no `DROP TABLE`, `DROP COLUMN`, `TRUNCATE`, or `DELETE FROM` statement in the active migration files. This is a source scan, not evidence those migrations have been applied successfully to any database.
- The schema uses tenant composite keys/foreign keys in major relationships, including membership-to-role, employee-to-branch/department/designation/manager, document-to-employee/type/version, recruitment records, and payroll records. Organization-owned tables generally cascade on organization deletion. This preserves referential consistency but means a hard organization delete cascades broadly; prefer suspended/closed/soft-deleted lifecycle states and require explicit retention approval for any physical deletion.
- Uniqueness includes global user email, organization slug, organization-scoped role key and employee ID, membership `(userId, organizationId)`, document `(organizationId, employeeProfileId, documentTypeId)`, payment provider transaction ID, webhook `(provider, providerEventId)`, and other module natural keys. Review whether global email uniqueness remains intended if one human must use multiple identities.
- The migrations include both structural DDL and data/permission/catalogue inserts. Most DDL adds tables, indexes, columns, and constraints; adding constraints or indexes on large production tables can take locks and should be reviewed against table size and deployment window. No migration was replayed here.
- `apps/api/prisma/migrations.backup` is a separate, inactive backup directory containing only three earlier migration folders; Prisma CLI uses `prisma/migrations`. Schema `.backup`/`.bak` files are not authoritative. One current migration, `20261118170000_grant_org_admin_vendor_permissions`, was already untracked in the pre-existing worktree; confirm it is included in the reviewed release artifact before deployment. I did not stage it.
- Actual migration-history consistency cannot be established without inspecting `_prisma_migrations` in a dedicated database. `prisma migrate status` was not run because the configured URL targets `hrm_dev`.

## Sensitive data and integrity controls

Sensitive database content includes password hashes, reset/invitation token hashes, refresh-token hashes, employee identity/contact data, salary/payroll and bank-related information, candidate data/resumes, attendance GPS coordinates/device metadata, audit metadata, and subscription/payment identifiers. Password/token values are not stored as raw tokens in the reviewed auth schema. Database/provider encryption at rest and TLS must be configured by the database owner; backups must use separate managed encryption. There is no field-level encryption for salary, profile, or GPS columns in the current schema.

Foreign keys, unique constraints, decimal money fields, and transaction boundaries provide useful integrity controls. Document upload writes the encrypted blob first, then writes DB metadata in a serializable transaction; failure cleanup removes the blob. Attendance writes image evidence and then creates/updates the attendance row in a DB transaction with best-effort file cleanup on DB failure. A process crash between file write and DB commit can still leave an orphan blob. A periodic orphan inventory/cleanup process is not implemented; any cleanup must compare against live DB references and use a grace period.

## File storage findings and changes

### Documents

`DocumentStorage` stores PDF/JPEG/PNG blobs outside PostgreSQL using AES-256-GCM with random IV and authentication tag. The filename is a random UUID storage key, writes use private directory/file modes (`0700`/`0600` on POSIX), upload validates MIME/extension/content and configured file size, and API service authorization scopes reads to the user's organization and employee/document policy. Document content encryption depends on retaining the 32-byte encryption key. Key rotation requires re-encrypting existing objects before retiring the old key; no key-version metadata/rotation job currently exists.

### Attendance evidence

Attendance images were previously written as plaintext JPEG/PNG/WebP under a local directory. New writes now use AES-256-GCM with random IV/tag and an `HRMATT01` storage marker when `ATTENDANCE_STORAGE_ENCRYPTION_KEY` is configured. Production environment validation now requires that key plus explicit absolute `DOCUMENT_STORAGE_DIR` and `ATTENDANCE_STORAGE_DIR` paths. The default attendance path now resolves consistently from the API working directory across source/build modes instead of changing with `__dirname`. Legacy plaintext evidence remains readable for compatibility; existing plaintext files must be re-uploaded or re-encrypted before claiming at-rest protection for historical evidence. In non-production, attendance evidence remains plaintext if the optional key is unset; configure a development key to exercise encrypted storage locally.

The evidence download route continues to go through attendance-record authorization and sets private/no-store headers. Image bytes are capped at 5 MB and JPEG/PNG/WebP signatures are checked. Attendance latitude/longitude/accuracy remain plaintext database fields and require database/provider encryption and strict staff access controls.

### Durability and object storage

Both storage services use local filesystem directories. `docker-compose.yml` defines a PostgreSQL volume only; it has no API service or persistent API file volume. `DOCUMENT_STORAGE_DIR` and `ATTENDANCE_STORAGE_DIR` are configurable, but an absolute path does not prove that the deployment mount survives container replacement or is backed up. Therefore local filesystem persistence is an availability/data-loss risk on ephemeral hosts.

No S3-compatible client, object-storage adapter, provider endpoint/bucket, or provider credentials are present. The `.env.example` placeholders are not an implementation. I did not invent a provider or add an untestable adapter. The repository now ignores `apps/api/private/documents/` to avoid accidental addition of local private files. Before deployment, mount both configured paths to private durable encrypted volumes and back them up together with PostgreSQL, or provide a provider/architecture decision and test credentials for a supported private object-storage adapter. Keep object ACLs private; use server-side encryption, TLS, restricted service identity, lifecycle/versioning, and ensure DB object references and objects are backed up consistently.

## Backup and retention configuration to implement with the deployment owner

No backup schedule, storage bucket, KMS key, retention policy, alerting, or restore evidence is configured in this repository/environment. The `postgres_data` Docker volume is persistence, not a backup. The prior deployment guide included a plain `pg_dump > backup.sql` example; I replaced that section with the required secure configuration and restore-drill policy, but did not configure a provider.

Recommended configuration (targets, not verified capability):

- Provider-managed encrypted PostgreSQL backups plus PITR/WAL retention of at least 7 days; retain at least 35 daily restore points. Target RPO: 15 minutes. Confirm the selected provider actually supports the target.
- A separate daily logical backup in custom format, encrypted before leaving the backup job (KMS envelope encryption or an approved public-key encryption workflow) and uploaded to a private, versioned bucket in a separate account/project.
- Retain 35 daily and 12 monthly encrypted copies; enable object lock/retention controls and alert on missed backup, checksum mismatch, or failed restore. Restrict restore/decrypt identities separately from application identities.
- Back up private document and attendance object volumes/buckets with compatible point-in-time/consistent snapshots or use a manifest/backup window ensuring DB storage references and blob data can be restored together.
- Run a restore drill at least quarterly in a new isolated disposable environment. Keep restored HR/financial data private and dispose of the restored environment using the provider's approved process.
- Set an owner-approved RTO (not established by this audit); measure restore duration before claiming it.

## Recovery and restore procedure (not executed)

Provider-specific setup is required first: managed backup/PITR enabled; encryption key and restore identity configured; storage paths/buckets durable; a dedicated empty disposable restore database and isolated application environment provisioned. Never substitute `hrm_dev` or production for the restore target.

Example shell procedure for an approved `age`-encrypted custom-format backup. These are templates only; no backup was made and no credentials/URLs are included:

```sh
# Scheduled backup job: stream directly into encryption; never leave plaintext on disk.
pg_dump --format=custom --no-owner --no-privileges "$DATABASE_URL" \
  | age --encrypt --recipient "$BACKUP_AGE_RECIPIENT" \
  > "hrm-$(date -u +%Y%m%dT%H%M%SZ).dump.age"

# Restore only into a newly provisioned, empty disposable database.
age --decrypt --identity "$BACKUP_AGE_IDENTITY_FILE" backup.dump.age \
  | pg_restore --exit-on-error --no-owner --no-privileges \
      --dbname "$DISPOSABLE_RESTORE_PGURI"

# Point Prisma only at that disposable database for status verification.
DATABASE_URL="$DISPOSABLE_RESTORE_PRISMA_URL" pnpm --filter @hrm/api prisma:migrate:status
```

`DISPOSABLE_RESTORE_PGURI` is a libpq connection URI for `pg_restore`; `DISPOSABLE_RESTORE_PRISMA_URL` is that same isolated database in the Prisma URL format (including any Prisma `schema` query option required by the deployment). Keep both values in the restore job's secret/configuration store, not in shell history or this report.

Then verify restore checksum, migration list, health/readiness, representative tenant and auth records, row-count/control totals, document/attendance object readability, and application smoke checks. Record timestamps, duration, migration state, and health results. If restoring a managed snapshot/PITR, use the provider's new-instance restore workflow, never overwrite the production database. Preserve encryption keys and historical key versions for the full backup/object retention period.

## Disposable migration and restore test status: BLOCKED

The repository `.env` is configured for local `hrm_dev`; it was inspected only for database-name classification and never connected to. The existing E2E setup also restricts itself to `hrm_dev`. No test-only database URL, encrypted backup artifact, backup identity/key, object-storage credentials, or disposable restore target is configured. Consequently:

- `prisma migrate deploy`, `prisma migrate status`, `pg_dump`, and `pg_restore` were not run.
- No backup or restore success is claimed.
- No migration replay/upgrade from an older schema was verified.
- No filesystem/object-store durability, key rotation, or cross-resource restore consistency was verified.

Unblock with an isolated PostgreSQL instance and unmistakably test-only database name, a backup artifact/checksum, encrypted backup identity, private storage test credentials or mounted disposable volume, and a private isolated app environment. Run existing migrations only against that new disposable database; capture a baseline schema, apply migrations, verify Prisma status, take an encrypted backup, restore to a second new database, run integrity and application smoke checks, and then dispose both test databases/volumes using owner-approved procedures. Keep the current preflight blocking any `hrm_dev` target.

## Changed files in this pass

- `apps/api/src/attendance/attendance-evidence.storage.ts` — AES-256-GCM for keyed writes, compatibility reads for legacy files, consistent path default.
- `apps/api/src/attendance/attendance-evidence.storage.spec.ts` — encrypted-at-rest/readback and legacy-read tests.
- `apps/api/src/config/env.validation.ts` — production attendance key and absolute private durable storage path requirements.
- `apps/api/src/config/env.validation.spec.ts` — production storage configuration tests.
- `.env.example` — new attendance encryption-key placeholder and production-path guidance.
- `.gitignore` — ignores local private document blobs.
- `DEPLOYMENT_GUIDE.md` — replaces plaintext backup example with encrypted backup/retention and isolated restore-drill requirements.
- `audit-report/WORKSTREAM_D_DATABASE_STORAGE.md` — this report.

## Commands and exact results

Executed from the repository root:

| Command | Result |
| --- | --- |
| `pnpm --filter @hrm/api prisma:validate` | Exit 0 — schema valid. It does not compare against applied database history. |
| `pnpm --filter @hrm/api typecheck` | Exit 0. |
| `pnpm --filter @hrm/api test -- --runInBand src/attendance/attendance-evidence.storage.spec.ts src/config/env.validation.spec.ts src/documents/document-storage.spec.ts` | First run exit 1 due two incorrect test expectation strings; after correction and adding tamper-detection coverage, final rerun exit 0 — 3 suites, 25 tests passed. |
| Static migration inventory | Exit 0 — 19 active SQL files; 194 index statements; 119 FK statements; no flagged DROP/TRUNCATE/DELETE statements. |
| Database migration status/replay/backup/restore | Not run — **BLOCKED** to avoid the configured `hrm_dev`; no isolated disposable test DB/provider backup credentials exist. |

No Prisma schema or migration file was changed in this pass. No commits or pushes were made.
