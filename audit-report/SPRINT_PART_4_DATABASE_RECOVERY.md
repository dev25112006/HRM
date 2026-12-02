# Sprint Part 4: Database Recovery and File Storage

Date: 2026-11-18
Status: **NOT VERIFIED FOR PRODUCTION; recovery and durable file storage are release blockers**

## What was inspected

- `apps/api/prisma/schema.prisma`, all 19 migration directories and their `migration.sql` files, `migration_lock.toml`, Docker Compose, Prisma service/config, workflow/docs searches, and document/attendance upload paths.
- No `.github` backup job, backup cron/worker, or object-storage SDK/configuration was found. Docker Compose starts only local PostgreSQL 16 with a named local volume; it does not define backup automation.
- No database writes, migration deploy, reset, restore, file deletion, or storage-provider setup was performed.

## Database evidence

- Prisma schema validation passed with Prisma CLI 6.19.3 using a dummy, non-routable validation URL (schema-only; no DB contact): `pnpm --dir apps/api exec prisma validate --schema prisma/schema.prisma`.
- 19 ordered migration directories exist and each contains a non-empty SQL migration. The latest source migration is `20261118170000_grant_org_admin_vendor_permissions`.
- Static schema inventory: 59 models, 137 `@@index`, 48 composite `@@unique`, 17 field-level `@unique`, and 165 relation annotations. Scoped composite uniqueness and foreign-key relations are present in tenant-owned areas (including membership/role, employee/department/branch/designation/manager, documents, payroll, and vendors). These are schema-source facts, not proof that a live production DB has those constraints.
- The repository’s existing `DATABASE_AUDIT.md` records a previous successful read-only status query for local `hrm_dev`: 19 migrations, schema up to date. During this audit, the current `prisma migrate status --schema prisma/schema.prisma` retry identified the configured target as `hrm_dev` at `localhost:5432`, but failed before querying migration history because Windows could not spawn Prisma’s schema engine (`spawn EPERM`). Therefore I cannot independently confirm current `_prisma_migrations` state in this pass. No `migrate deploy` was run.
- The repository `.env` URL has only the `schema` query parameter; no Prisma pool settings are configured in that URL. No pooler/connection-capacity setting is represented in source. Render plan limits, service instance count, and any provider-side pooling are human/provider checks.
- Critical flows use Prisma transactions in provisioning, password/session changes, employee operations, leave approvals and balance ledger changes, payroll calculation/transitions, document version/review operations, and commerce. Payroll/document paths also use row locks or serializable transactions. Their concurrency behavior still needs a database-backed load/integration test.
- Docker Compose is development-only: bind on loopback, named local volume `postgres_data`, no backup service or restore job. This volume is not a production backup.

## File-storage findings

| Data | Current location/handling | Validation/access | Production concern |
|---|---|---|---|
| Employee profile image | `avatarUrl` string in `User`; no binary upload route found | DTO accepts HTTP/HTTPS URL | External URL durability/security depends on its host; no image storage is managed by this project |
| Attendance check-in/out evidence | Local disk via `AttendanceEvidenceStorage`; `ATTENDANCE_STORAGE_DIR` or default `apps/api/private/attendance` | 5 MiB; JPEG/PNG/WebP signatures checked; generated UUID filename; directory mode 0700 and file mode 0600; returned through tenant-scoped attendance lookup/permission checks | Raw image bytes are not encrypted by this storage class; Render web service filesystem is ephemeral unless a persistent disk is attached/configured |
| Employee documents | Local disk via `DocumentStorage`; `DOCUMENT_STORAGE_DIR` or `<process.cwd()>/private/documents` | PDF/JPEG/PNG MIME, extension and basic signature checks; configurable 1–50 MiB (default 5 MiB), interceptor cap 50 MiB; AES-256-GCM; random `.enc` storage key; directory/file modes 0700/0600; service applies tenant/role checks on upload and download | Local path is not configured to a durable Render mount; encryption key must be securely backed up/escrowed or documents become unreadable. No object-storage integration exists |
| Employee CSV import | In-memory multipart file; parsed and discarded after processing | 5 MiB controller/service cap; DTO validation and tenant-derived creation | Not a durable stored artifact |

Document bytes are written before their DB transaction and removed on a caught transaction failure. A process crash between file write and DB commit can leave an orphan. Attendance evidence has the same write-before-DB pattern and compensating cleanup for caught errors. There is no orphan reconciliation job. A durable backend needs a cleanup/reconciliation strategy and must keep the file backup, database metadata, and document encryption key aligned.

Render documents state that service filesystems are ephemeral by default; only paths under a configured persistent disk mount survive redeploy/restart. Render disks are single-instance, prevent service scaling beyond one instance, and disable zero-downtime deploys. No disk is evidenced here. A private object store is the preferred multi-instance design, but no provider/credentials were available, so integration was not invented or added.

## Backup and recovery policy proposal (not configured)

This is a recommended operating policy, not evidence of current backups:

- **Frequency:** enable provider PITR if the actual Render PostgreSQL plan supports it; additionally take an encrypted full logical `pg_dump` daily. Back up private file objects daily as well.
- **Retention:** propose 35 daily logical/file recovery points plus 12 monthly copies for 12 months, subject to privacy, customer-contract, and jurisdictional retention rules. Render dashboard logical exports are documented as retained for 7 days only; do not treat that as the proposed offsite retention. Current Render PITR recovery windows depend on workspace plan (Hobby 3 days; Pro+ 7 days); confirm the actual workspace/service plan.
- **Encryption:** TLS for transfer; encrypted-at-rest backup destination with a separately controlled key; client-side archive encryption for offsite logical backups. Store the document AES key in an independent secrets manager with tightly controlled recovery access. Never store key material beside the backup.
- **Access:** dedicated least-privilege dump identity, restricted IP/access policy, MFA for provider dashboard, separate backup operator role, audit logging, no production credentials in source/command history, and alert on missed/failed backup jobs.
- **RPO target:** proposed <=15 minutes when provider PITR is enabled and verified; <=24 hours for daily logical dumps alone. Actual attainable RPO is unmeasured and plan-dependent.
- **RTO target:** proposed <=4 hours for database service restoration. This is an objective only, not a measured result. File recovery and application cutover may take longer until drilled.
- **Verification:** each dump must exit successfully, pass `pg_restore --list`, receive a SHA-256 checksum, be encrypted and uploaded to offsite storage, and trigger a success/failure alert. Perform a restore into a newly created disposable database at least quarterly; record target identity, backup ID/hash, migration count, selected table count checks, file-object checks, restore duration, and application smoke-test results.

### Safe manual logical backup procedure (PowerShell example)

Use PostgreSQL client tools compatible with the server major version. Have an operator configure a protected `pg_service.conf` entry (`PGSERVICE=hrm-prod-backup`) and a separate restricted `PGPASSFILE`, with provider-required TLS. These files and the production connection information are not to be committed or pasted into logs.

```powershell
$env:PGSERVICE = 'hrm-prod-backup'
$env:PGSERVICEFILE = '<protected path to pg_service.conf>'
$env:PGPASSFILE = '<protected path to pgpass file>'
$backupRoot = '<restricted backup staging directory>'
$stamp = Get-Date -Format 'yyyyMMdd-HHmmss'
$archive = Join-Path $backupRoot "myr-hrm-$stamp.dump"

pg_dump --format=custom --no-owner --no-privileges --file $archive
if ($LASTEXITCODE -ne 0) { throw 'pg_dump failed; do not publish this archive' }
pg_restore --list $archive | Out-File "$archive.toc.txt" -Encoding utf8
if ($LASTEXITCODE -ne 0) { throw 'Archive listing verification failed' }
Get-FileHash -LiteralPath $archive -Algorithm SHA256
```

Then encrypt and copy the archive plus checksum to the approved offsite destination; verify the uploaded bytes/checksum and alert status. The command above was documented only; it was not run and no archive was created.

### Safe restore procedure (new empty disposable target only)

1. Create a **new** isolated PostgreSQL database/instance with a distinct name and access policy. Never point restore commands at existing development or production databases. Confirm target identity using provider dashboard and a sanitized `SELECT current_database()` before restoring.
2. Verify source archive checksum, decrypt only in a restricted workspace, run `pg_restore --list`, and confirm PostgreSQL major-version compatibility.
3. Configure separate `PGSERVICE=hrm-restore-drill` and protected credential files to point only to the new empty target.
4. Restore without `--clean`, `--if-exists`, or drop/reset options:

```powershell
pg_restore --dbname='service=hrm-restore-drill' --exit-on-error --no-owner --no-privileges --single-transaction '<verified archive path>'
if ($LASTEXITCODE -ne 0) { throw 'Restore failed; preserve target for investigation' }
```

5. Compare `_prisma_migrations` count/names and selected aggregate table counts to a signed backup manifest; run read-only schema status if the Prisma engine is available; check that document records resolve to decryptable file objects with the separately escrowed key; run smoke tests only against this disposable target.
6. Record backup ID, hash, source/target IDs, completion time, migration state, counts, document/object verification, and elapsed recovery time. Keep the original source untouched. Do not cut over or delete anything as part of the drill.

For a Render PITR event, use the provider recovery workflow that creates a separate recovery instance, validate it before any connection-string change, and retain the original until a separately approved cutover. Current Render docs describe PITR windows and a new recovery instance; confirm actual plan eligibility in the dashboard before relying on it.

## Drill and deployment status

- No separate disposable test database was available/configured. The repository has local `hrm_dev` only; Docker was unavailable in the prior environment audit. A restore drill was **not performed**. No backup/restore success is claimed.
- Render PostgreSQL plan/backup settings, Render disk configuration, offsite bucket, encryption, lifecycle, alerting, exact pool limits and production database migration state all require provider-console or human verification.
- No production file-storage provider was available. Do not accept customer documents or attendance evidence on an ephemeral Render filesystem. Before launch choose private object storage with access policy/versioning/encryption or configure and test a Render persistent disk with its scaling/availability tradeoffs.

## References

- [Render Postgres Recovery and Backups](https://render.com/docs/postgresql-backups)
- [Render Persistent Disks](https://render.com/docs/disks)
- [PostgreSQL 16 `pg_dump` documentation](https://www.postgresql.org/docs/16/app-pgdump.html)
