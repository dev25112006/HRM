# Deployment Sprint — Phase 1: Local Build and Startup

Date: 2026-11-19 (local time)

## Verdict

**PARTIAL.** The frontend production build and both typechecks pass when Next writes to an isolated custom output directory. API tests pass and both local HTTP health checks returned 200. The API build remains blocked before Nest compilation because Prisma cannot atomically replace its Windows query-engine DLL. The default OneDrive-backed generated directories remain unsuitable for reliable Windows builds. No schema, migration, dependency, application source, or environment file was changed.

## Actual root causes and evidence

### Prisma API

- `apps/api/scripts/dev-watch.cjs` uses `.dist-dev.watch.lock` to serialize API dev watchers. It does not serialize an ordinary `pnpm build` or manual Prisma generation against a watcher. No overlapping Prisma generator process was observed during this audit, so concurrent generation is a possible race but is **not established as the cause** of the observed failures.
- `apps/api/scripts/prisma.cjs` invokes the Prisma CLI from `apps/api`; the schema uses the default generated client output. API package versions are aligned: `prisma` and `@prisma/client` are both 6.19.3. The resolved client and engine are under the repository's pnpm store in `node_modules/.pnpm/...`, beneath the OneDrive-synced repository.
- Windows reports the engine file path as a Microsoft Cloud Files reparse point (`fsutil reparsepoint query` tag `0x9000a01a`). OneDrive.exe was running (PID 24616). Multiple old `query_engine-windows.dll.node.tmp*` files are present; they were left untouched.
- Generation failed both in the sandbox and with host permissions with `EPERM` renaming a newly created `.tmpNNNNN` file to `query_engine-windows.dll.node`. The API build fails at the same rename before `nest build` starts. This confirms the failure is not only sandbox policy. The OneDrive Cloud Files layer is the strongest evidence-based cause; the exact process holding/denying the DLL could not be identified. Windows module inspection was unavailable for the pre-existing API listener, and no unknown process was stopped.

### Next.js frontend

- `apps/web/next.config.ts` already supports `HRM_NEXT_DIST_DIR`; default output names are `.next-development` and `.next-production`.
- Both generated Next directories were Cloud Files reparse points (`0x9000e01a`), including `.next-development/cache`. This is direct evidence that Next is operating through OneDrive-managed directory placeholders. The reported `EINVAL readlink` is consistent with that filesystem interaction, although the original failing stack was not available for this run.
- Starting the dev server with `HRM_NEXT_DIST_DIR=..\\..\\..\\..\\..\\AppData\\Local\\Temp\\hrm-next-phase1-dev-20261119` succeeded outside the sandbox; warmed `GET /` returned HTTP 200 in 0.238 seconds. The initial request while compiling took about 20.1 seconds. The configured local API `/health` probe returned HTTP 200.
- The isolated temp-dir build compiled, but Next's generated route types could not resolve the `next` package from that external output directory. A fresh custom output directory under `apps/web` then built successfully. Thus the safe build workaround for this repository is a custom in-project output directory, provided worker spawning is permitted. Its output directory was retained and not deleted.
- Next rewrote `apps/web/tsconfig.json` and `apps/web/next-env.d.ts` during builds. Those generated references were restored to their pre-build contents. They are not part of this workstream's source changes.

## Fixes and changed files

- No code/config fix was applied: available evidence points to the repository's OneDrive Cloud Files backing, while changing generated Prisma paths or framework configuration would be a broader, unverified workaround. No existing user changes were discarded.
- The API watcher lock was reviewed and left unchanged; it already guards duplicate dev watchers but does not cover all generator invocations.
- This report is the only intentional file created for this workstream: `audit-report/DEPLOYMENT_SPRINT_PHASE_1.md`.
- Recommended safe local workaround: make a separate copy/clone of the repository in a non-OneDrive local workspace (do not move or remove this working copy), then run Prisma generation and API build there. For Next local runs in this checkout, use a fresh custom `HRM_NEXT_DIST_DIR` as demonstrated. This recommendation is not a claim that Prisma succeeds elsewhere; it remains unverified.

## Build, tests, startup and measurements

| Check | Command / configuration | Result |
|---|---|---|
| Prisma generation | `pnpm --filter @hrm/api prisma:generate` | Exit 1; EPERM temp-engine rename, both sandbox and host-permission attempts |
| API build | `pnpm --filter @hrm/api build` | Exit 1; same Prisma rename, Nest compilation not reached |
| API typecheck | `pnpm --filter @hrm/api typecheck` | Exit 0 |
| API tests | `pnpm --filter @hrm/api test -- --runInBand` | Exit 0; 40 suites, 397 tests passed, 105.005 s |
| Web typecheck | `pnpm --filter @hrm/web typecheck` | Exit 0 (also rerun after restoring generated Next references; exit 0) |
| Web build, sandbox | `HRM_NEXT_DIST_DIR=..\\..\\..\\..\\..\\AppData\\Local\\Temp\\hrm-next-phase1-build-20261119 pnpm --filter @hrm/web build` | Exit 1; worker spawn EPERM under sandbox |
| Web build, external temp with host permission | Same command outside sandbox | Exit 1; compile succeeded, generated types could not resolve Next package from external temp output |
| Web build, in-project custom dist with host permission | `$env:HRM_NEXT_DIST_DIR='.next-phase1-build'; pnpm --filter @hrm/web build` | Exit 0; all 61 static pages generated; compile reported 10.9 s on the successful incremental invocation. Warnings include existing unused imports, hook dependency warnings and `<img>` use. |
| Frontend startup | `HRM_NEXT_DIST_DIR=..\\..\\..\\..\\..\\AppData\\Local\\Temp\\hrm-next-phase1-dev-20261119 pnpm --filter @hrm/web dev` | Started; warmed `GET /` HTTP 200, 0.238 s (first compiling request ~20.1 s) |
| API health | `GET http://127.0.0.1:4000/health` | HTTP 200, 92-byte response from a pre-existing listener (PID 16940); no database readiness route called |
| Frontend HTTP | `GET http://127.0.0.1:3000/` | HTTP 200, 13,967-byte response |
| Configured frontend-to-API probe | Local `NEXT_PUBLIC_API_BASE_URL` read without printing its value; GET `<configured loopback origin>/health` | HTTP 200 |
| Diff whitespace check | `git diff --check` | Exit 0; Git emitted only existing CRLF conversion warnings |

The web bundle report showed 102 kB shared first-load JavaScript for App Router pages. These are build outputs, not a production traffic benchmark. No load test was run, no database write was made, and no connection to `hrm_dev` or production was attempted.

## Startup/process safety notes

- Port 4000 was already owned by Node PID 16940 before the frontend startup attempt. Its API health endpoint answered successfully, but its command-line/module details could not be safely established. It was not stopped or replaced.
- The frontend dev server launched for this verification remains running on port 3000 (Node PID 27972). It was not stopped. The temp-dir cache and in-project custom build output were retained; no cleanup was attempted.
- The sandbox itself rejected Next worker creation (`spawn EPERM`); an approved host-permission run was used for the successful in-project build.

## Remaining blockers and risks

1. Prisma generation and API build are not verified; the atomic DLL replacement is still blocked under the OneDrive Cloud Files path. Exact lock owner, OneDrive versus any other filesystem filter, and behavior in a non-OneDrive checkout remain unverified.
2. Default Next output under `.next-development`/`.next-production` remains backed by Cloud Files reparse points. The custom output workaround demonstrates startup/build viability, not that the default output paths have been repaired.
3. API health was observed on an already-running process, not a newly launched API build. A fresh API launch was not attempted because the current `.env` target was not validated as safe from `hrm_dev` and an unknown API process already owns port 4000.
4. No production database, provider, deployment, replica, or load verification was performed. API-to-database readiness, file/email/payment integrations, and multi-replica behavior are outside the evidence collected here.

## Recommended next deployment action

Create a separate working copy outside OneDrive, leave this modified checkout intact, and run Prisma generation plus the API build there after confirming its `.env` points only to an isolated non-production database. If Prisma succeeds there, retain the non-OneDrive workspace for builds. Then perform API startup and DB readiness verification against that isolated environment before considering deployment. Do not treat the successful frontend build or the pre-existing health listener as deployment approval.
