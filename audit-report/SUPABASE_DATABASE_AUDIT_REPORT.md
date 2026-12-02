# Supabase PostgreSQL Integration Audit

Assessment date: 2026-11-22

## Summary

**Runtime Prisma-to-Supabase connectivity: PASS.** The original failure was an invalid PostgreSQL URL: the password contained URL-reserved characters that had not been percent-encoded. The credential component was encoded without changing the existing Supabase host or database. The runtime URL now also explicitly sets `pgbouncer=true` and `sslmode=require` for the configured Supabase transaction pooler. A real Prisma Client query returned successfully from Supabase.

**Application schema readiness: WARNING.** NestJS initializes Prisma and starts, but `/health/readiness` returns 503 because `CommerceOutbox` and `TenantSubscription.priceId` are absent. Prisma's read-only migration status command reported the repository's 20 migrations as unapplied in the first completed run. No migration, reset, push, seed, or database write was performed.

## Environment and URL audit

- Active connection file: root `.env`. Root `.env.local` and `apps/api/.env` are absent. `apps/web/.env.local` contains only `NEXT_PUBLIC_API_BASE_URL`; it does not select a database.
- Other API `.env.*` files are demo/test account configuration and are not loaded by the Prisma or NestJS startup paths. `.env.example`, `.env.production.example`, and `.env.staging.example` are templates, not active configuration.
- `apps/api/prisma/schema.prisma` uses PostgreSQL with `url = env("DATABASE_URL")`.
- Prisma CLI wrapper `apps/api/scripts/prisma.cjs` loads root `.env` via dotenv, then passes the environment to Prisma. Existing process environment variables take precedence because dotenv does not override them by default. No `DATABASE_URL` override was present in the inspected shell environment.
- NestJS `main.ts` and `ConfigModule.forRoot` both load root `.env` relative to the API working directory. Process-provided variables likewise take precedence. `PrismaService` connects through the generated Prisma Client and checks `CommerceOutbox` during initialization.
- Sanitized URL metadata: `postgresql:` scheme; provider host matches Supabase; database `postgres`; schema `public`; port 6543; username and password present; no URL whitespace. Port 6543 and the Supabase pooler hostname identify the transaction-pooling endpoint. The configured URL originally had no query options.
- Exact original parse defect: raw reserved characters in the password made the URL invalid for Prisma (P1013). Those characters are now percent-encoded. No URL or password was printed or copied into this report.
- Connection settings now include `pgbouncer=true` for Prisma prepared-statement compatibility with Supabase transaction pooling and `sslmode=require` to require TLS. Supabase documents the transaction pooler on port 6543 and the `pgbouncer=true` Prisma parameter in its [Prisma guide](https://supabase.com/docs/guides/database/prisma) and [pooler connection guide](https://supabase.com/docs/guides/database/connecting-to-postgres). Prisma's [v6 connection URL reference](https://www.prisma.io/docs/orm/v6/reference/connection-urls) requires percent-encoding special characters in PostgreSQL URL components.
- The root `.env` does not currently contain `DIRECT_URL`. The active pooler URL is appropriate for Prisma Client runtime after the settings above, but Prisma migration commands should use a direct or session-pooler endpoint. The user has said they will configure a protected `DIRECT_URL`; no value was requested in chat or invented. After it is available, set Prisma's datasource `directUrl` to that variable before using migration CLI commands.
- No Render endpoint was detected in the active URL metadata. Historical Render references remain in deployment guidance/templates; they are not loaded by Prisma or NestJS.

## Verification results

| Check | Status | Result |
|---|---|---|
| URL syntax and provider | PASS | Parsed PostgreSQL URL; sanitized host classification is Supabase transaction pooler on port 6543. |
| Prisma schema validation | PASS | `pnpm --filter @hrm/api prisma:validate` passed after the URL changes. |
| Prisma Client connectivity | PASS | Read-only `SELECT 1`, `current_database()`, `current_schema()`, and server-version query succeeded using the final `DATABASE_URL`. No rows were changed. |
| Database identity | PASS | Database `postgres`, schema `public`; Supabase provider was confirmed from sanitized configured host metadata. |
| PostgreSQL version | PASS | 17.12. |
| Connection latency | PASS | Approximately 3.0 seconds for the combined read-only query in this environment. |
| NestJS / Prisma initialization | PASS with schema warning | NestJS connected and started on port 4000. Startup reports `CommerceOutbox` missing; readiness still confirms `databaseConnected: true`. |
| API health | PASS | `GET /health` returned HTTP 200. |
| API readiness | WARNING | `GET /health/readiness` returned HTTP 503: database connected, `CommerceOutbox` missing, and `TenantSubscription.priceId` missing. |
| Prisma CLI database reachability | WARNING | `prisma migrate status` reached the Supabase endpoint. Its completed read-only run reported all 20 local migrations as unapplied and exited 1. A later run after adding explicit SSL remained at datasource discovery and was canceled without changes. Recheck CLI migration status after `DIRECT_URL` is configured; do not apply migrations as part of this audit. |
| Database permissions | NOT TESTED | No permission-changing or write checks were attempted. |
| Migration history / schema drift | WARNING | The CLI status result indicates the local migration set is not recorded as applied. The exact history/catalog state needs a deliberate read-only check via the direct/session endpoint before any repair. |
| Attendance migration coverage | WARNING | Static SQL inspection still finds no migration creating `AttendanceRecord`, `Shift`, `EmployeeShiftAssignment`, `AttendanceStatus`, or `AttendanceSource`; the photo/location migration assumes `AttendanceRecord` already exists. This is a repository finding, not a claim about additional objects in the live database. |
| CRUD / tenant-isolation tests | NOT TESTED | No records were created or modified. |

## Changes and safety

- Root `.env`: percent-encoded the existing Supabase password component; added `pgbouncer=true` and `sslmode=require`. Supabase host, port, username/password meaning, and database path remain the same.
- This report was updated with the verified connection results.
- No application source, Prisma schema, migration file, or production data was changed. No migration was applied, no migration history was edited, and no `db push` or reset was run.
- A read-only connection attempt inside the restricted sandbox returned a Windows TLS error. The same Prisma query outside that network restriction succeeded; this was an execution-network limitation, not a remaining URL parse failure.
- The active NestJS watcher was restarted after the configuration correction. It currently connects to Supabase, while readiness remains false until the missing schema is addressed through a separately reviewed and approved migration plan.

## Required next steps

1. Configure the Supabase direct or session-pooler connection as `DIRECT_URL` in the protected root `.env`; do not paste credentials into chat or source control.
2. Configure Prisma's `directUrl = env("DIRECT_URL")` for CLI migration commands while keeping `DATABASE_URL` as the runtime transaction-pooler URL. Then run only read-only status/catalog checks first.
3. Have the database owner compare `_prisma_migrations` and PostgreSQL catalogs with all 20 migrations and the Prisma schema. Investigate attendance object coverage and any failed/partially applied migration.
4. Prepare and review a forward-only additive migration for the proven schema delta. Apply nothing until the database owner approves the exact migration and confirms a recoverable backup.
5. Recheck `/health/readiness` after an approved schema repair. Do not use `migrate reset`, production `db push`, or blind `migrate resolve`.

