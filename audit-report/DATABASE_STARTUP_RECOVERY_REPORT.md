# PostgreSQL connection and API startup recovery report

**Project:** MYR HRM SaaS Platform  
**Date:** 2026-11-17

## Root cause

The root `.env` is the API's active environment file and contains a valid PostgreSQL URL targeting `localhost:5432/hrm_dev` (credentials omitted). `apps/api/.env` and the repository `.env.local` are absent; `apps/web/.env.local` exists but has no `DATABASE_URL`. The Prisma schema reads `DATABASE_URL`; `main.ts`, `AppModule`, and `scripts/prisma.cjs` load the root `.env` when running from `apps/api`.

Compose is configured correctly: service `postgres`, image `postgres:16-alpine`, container `hrmsoftware-postgres-1`, host binding `127.0.0.1:5432 -> 5432`, health check `pg_isready`, and named persistent volume `hrmsoftware_postgres_data:/var/lib/postgresql/data`.

The actual connectivity fault was that Docker Desktop's Linux engine was stopped. Initially there was no Docker server and TCP `localhost:5432` refused connections. Launching the installed Docker Desktop restored the existing container. PostgreSQL logs show it detected an interrupted previous shutdown, ran automatic recovery, then logged “ready to accept connections.” The container is now `running` and `healthy`. There was no incorrect port mapping or `DATABASE_URL` host/port/database mismatch.

## Code changes

- `apps/api/src/prisma/prisma.service.ts` — retries Prisma connection during startup with 1s, 2s, 4s, and 8s backoff; logs sanitized Prisma codes and aborts startup after the retry window rather than pretending the DB is available.
- `apps/api/scripts/dev-watch.cjs` — restarts an unexpectedly exited API child with capped exponential backoff (1s up to 30s), keeps watching for code changes, and cancels retry timers on shutdown or a new build.
- `apps/api/src/health/health.service.ts` — readiness now checks database connectivity, `CommerceOutbox`, and the `TenantSubscription.priceId` column used by current application code.
- `apps/api/src/health/health.service.spec.ts` — tests database-outage and pending-schema readiness behavior.

## Verification

- Docker Compose reports `hrmsoftware-postgres-1` healthy at `127.0.0.1:5432`.
- The mounted volume is still `hrmsoftware_postgres_data` at `/var/lib/postgresql/data`.
- `Test-NetConnection 127.0.0.1 -Port 5432` — `True`.
- Direct Prisma Client `SELECT 1` using the root `.env` — succeeded.
- `pnpm --filter @hrm/api dev` — generated Prisma Client, TypeScript watch compilation found 0 errors, NestJS started and registered routes without P1001.
- Simulated a brief PostgreSQL pause and API child exit. During the outage readiness returned HTTP 503 with `databaseConnected=false`, while liveness remained HTTP 200. The watcher reported `restarting in 1000ms`, relaunched the API, and after unpausing PostgreSQL the database connection recovered.
- Final `/health` — HTTP 200.
- Final `/health/readiness` — HTTP 503 with `databaseConnected=true`, `commerceSchemaReady=true`, `subscriptionPriceSchemaReady=false`.
- `pnpm --filter @hrm/api test -- --runInBand src/health/health.service.spec.ts src/health/health.controller.spec.ts` — 2 suites, 3 tests passed.
- `pnpm --filter @hrm/api typecheck` — passed.
- `pnpm --filter @hrm/api prisma:migrate:status` (read-only) — found 16 migrations, including two unapplied migrations: `20261116130000_hr_manager_document_requirements` and `20261117120000_link_subscription_price`.

## Database preservation and remaining action

No database reset, migration deployment, seed, volume deletion, or destructive command was run. The outage exercise only briefly paused/unpaused the existing container; Prisma verification and health probes were read-only. The original named volume remains mounted.

**The API process starts and PostgreSQL connectivity is restored, but the service is not fully ready until pending migrations are reviewed and applied.** The missing `priceId` column is required by subscription queries. The other pending migration adds an HR Manager permission mapping. Both migration files were inspected; neither drops data. They were left unapplied to avoid changing unrelated permission records during a connectivity task. After confirming these pending changes are intended for this local database, apply with `pnpm --filter @hrm/api prisma:migrate:deploy`, then verify `/health/readiness` becomes HTTP 200 and platform subscription queries work.

The dev watcher was left running from `pnpm --filter @hrm/api dev`.
