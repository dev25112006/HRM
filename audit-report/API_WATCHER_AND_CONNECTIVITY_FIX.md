# API Watcher and Connectivity Fix

Assessment date: 2026-11-22

## Result

The watcher conflict and local UI-to-API network path are resolved. One API watcher is active and NestJS is listening on port 4000. The frontend responds on port 3000 and its cross-origin request to the API succeeds. Prisma successfully reached Supabase with a read-only `SELECT 1`.

**Application readiness is still degraded.** `GET /health/readiness` returns HTTP 503 because the configured database is reachable but the required `CommerceOutbox` table and `TenantSubscription.priceId` column are missing from the active schema. No migrations or data changes were made. Production schema repair requires a separate reviewed, approved migration operation.

## Root cause and process investigation

- PID 17844 was alive when inspected. It was the PID recorded in `apps/api/.dist-dev.watch.lock`; its process start time matched the lock creation time. This was not a stale lock at initial inspection.
- No process was listening on port 4000, and `/health` and `/health/readiness` both failed to connect. The watcher lock owner was therefore not serving a usable API. Windows process command-line inspection was denied by the host, so the lock owner could not be independently identified by command line.
- PID 17844 was sent SIGTERM only after rechecking that the lock still named that PID. The lock remained after the process exited. The replacement watcher recognized the dead PID through the existing lock implementation and recovered the stale lock; no lock file was manually removed and no lock-safety code was changed.
- The first replacement watcher compiled successfully but Prisma returned P1013. A structural check found URL-reserved characters in the existing Supabase password component were not percent-encoded. Only the credential component of the existing `.env` URL was encoded. Its Supabase host, port, and database path were preserved.
- A sandboxed Prisma attempt then returned a Windows TLS error. Running the same read-only Prisma `SELECT 1` outside the restricted network sandbox succeeded in 3.3 seconds. The API watcher was started with that network access.
- The current watcher lock owner is PID 15720, and the API process listening on port 4000 is PID 3880. The old PID 17844 is no longer present.
- Node is v24.22.0; the repository requests `>=24.22.1 <25`. The watcher emitted an engine-version warning, but compilation completed without TypeScript errors.

## Verification

| Check | Status | Observed result |
|---|---|---|
| Exactly one API watcher | PASS | One live PID is recorded in the watcher lock (15720); the previous owner is stopped. |
| API listener on port 4000 | PASS | `netstat` reported one listener, PID 3880. |
| `GET /health` | PASS | HTTP 200 with `status: ok` and service `hrm-api`. |
| `GET /health/readiness` | WARNING | HTTP 503; `databaseConnected: true`, `commerceSchemaReady: false`, `subscriptionPriceSchemaReady: false`. |
| Supabase database connectivity | PASS | Prisma read-only `SELECT 1` returned successfully; no credentials or database URL were printed. |
| Frontend on port 3000 | PASS | `GET /login` returned HTTP 200. `apps/web/.env.local` resolves to local API origin `http://localhost:4000`. |
| Frontend-origin API request / CORS | PASS | `GET /health` with `Origin: http://localhost:3000` returned HTTP 200 with `Access-Control-Allow-Origin: http://localhost:3000` and credentials enabled. |
| Authentication flow | NOT TESTED | No login was submitted and no credentials were used. |
| API logs | WARNING | Nest started and mapped routes. Prisma reported the missing `CommerceOutbox` table; the commerce outbox worker logs that it cannot poll until the table exists. |
| Migration history | NOT TESTED | No migration was applied. Catalog metadata queries did not complete reliably; readiness confirms the missing required objects. |

## Configuration and changes

- `apps/web/.env.local` points to `http://localhost:4000`; the frontend API helpers use `NEXT_PUBLIC_API_BASE_URL` with the same local fallback. No production URL was hardcoded.
- `apps/api/src/main.ts` allows `http://localhost:3000` in development, enables credentialed CORS, and defaults the API host to `0.0.0.0`; root `.env` explicitly sets port 4000 and includes the local frontend origin.
- `apps/api/src/prisma/prisma.service.ts` retries database initialization, then checks for `CommerceOutbox`. Nest can start with that table missing, but readiness correctly remains false.
- Files changed: root `.env` (percent-encoding reserved characters in the existing Supabase URL credentials) and this report. No application source, frontend configuration, schema, or migration file was changed.
- No reset, `db push`, migration, seed, or production data write was run.

## Required follow-up

Review the Supabase migration history and actual catalog with the database owner. Then prepare and approve the specific additive migration needed for the missing readiness objects, including any failed or pending migration state. Do not run `migrate deploy` or alter production until that review and explicit approval are complete. Once approved changes are applied, recheck `/health/readiness`.

## Local start commands

From the repository root, start both services together:

```powershell
pnpm dev
```

Or start them in separate terminals:

```powershell
pnpm --filter @hrm/api dev
pnpm --filter @hrm/web dev
```

Use the repository-declared Node version (24.22.1 or later within the 24.x range). Stop an existing watcher cleanly before starting another; the API watcher intentionally protects `dist-dev` with its lock.

