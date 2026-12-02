# HRM API Connectivity Diagnosis

## 1. Confirmed root cause

At the time of diagnosis, no process was listening on ports 3000 or 4000. Direct requests to `http://localhost:4000/health` and `http://127.0.0.1:4000/health` failed. The frontend's `NEXT_PUBLIC_API_BASE_URL` matched the root `.env` URL (`http://localhost:4000`), and `API_PORT` was set to the expected 4000. The Nest route is `/health`, with no global prefix, matching the frontend health URL.

Starting the API with the existing compiled output succeeded and `/health` returned `status: ok`, `service: hrm-api`. A request with origin `http://localhost:3000` returned HTTP 200 with `Access-Control-Allow-Origin: http://localhost:3000` and `Access-Control-Allow-Credentials: true`. This confirms the immediate cause was that the API server was not running. No code change to API URL, CORS, routes, cookies, or auth is warranted by the evidence.

## 2. Files changed

- `audit-report/API_CONNECTIVITY_FIX.md` (this report only)

No application code, environment files, database schema, or credentials were changed. Existing unrelated worktree changes were preserved. `apps/web/.env.local` contains the `NEXT_PUBLIC_API_BASE_URL` variable; its value is not reproduced here. `apps/api/.env` is absent; `apps/api/src/main.ts` loads the repository-level `.env` instead.

## 3. Exact fix implemented

No code fix was needed. The API was started using the existing compiled output. Its current availability depends on keeping that process running; if it is stopped, start it again with the command below. The health endpoint already exists and CORS already permits local development origins with credentials.

## 4. Commands executed and exit codes

Commands were run from the repository root unless shown otherwise.

| Command/check | Result |
| --- | --- |
| `pnpm --filter @hrm/api build` | Exit 1: Prisma client generation failed to rename `query_engine-windows.dll.node.tmp...` with `EPERM`; Nest compilation did not complete. |
| `pnpm --filter @hrm/web build` | Exit 1: Next.js build worker spawn failed with `EPERM`. |
| `pnpm --filter @hrm/api typecheck` | Exit 0. |
| `pnpm --filter @hrm/web typecheck` | Exit 0. |
| `pnpm --filter @hrm/api test -- --runInBand` | Exit 0: 40 suites and 385 tests passed. |
| `pnpm --filter @hrm/api start` | Running process; Nest reported successful startup and listening on port 4000. |
| `pnpm --filter @hrm/web dev` | Exit 1: Next.js dev worker spawn failed with `EPERM`. |
| HTTP GET `http://127.0.0.1:4000/health` | HTTP 200; JSON reported `status=ok`, `service=hrm-api`. |
| HTTP GET `/health` with `Origin: http://localhost:3000` | HTTP 200; ACAO matched origin and ACAC was `true`. |
| TCP connectivity to `127.0.0.1:4000` after API startup | Reachable. |

## 5. API connectivity verification

The backend health endpoint and its local development CORS response were verified over HTTP after starting the API. Before startup, neither expected service port had a listener. A complete browser-origin frontend request could not be verified because the Next.js dev server could not start under the current environment's `EPERM` worker-spawn restriction. Therefore this report confirms API reachability, but does not claim end-to-end frontend verification or that the browser error has been cleared in a running frontend.

## 6. Remaining issues or blockers

- The frontend dev server and production build are blocked by `spawn EPERM`; resolve the local Windows process/worker permission or locking issue and retry.
- The API build is blocked during Prisma client generation by an `EPERM` rename in `node_modules`; the already compiled API starts successfully, but rebuild verification remains outstanding.
- No running frontend was available to inspect browser logs or exercise login. Existing auth fetches use credentialed requests and the shared API base URL; no auth/CORS failure was observed during the available checks.

## Manual startup commands

From the repository root, start the API and frontend in separate terminals:

```powershell
pnpm --filter @hrm/api start
```

```powershell
pnpm --filter @hrm/web dev
```

The API must first be built successfully if `apps/api/dist` is missing or stale. The build was blocked in this verification run as described above.
