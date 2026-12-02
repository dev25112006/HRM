# Prisma Windows DLL EPERM Investigation and Mitigation

Date: 2026-11-19

## Status

**PARTIAL — the repeated, unnecessary generation path is mitigated, but explicit Prisma Client generation is still blocked.** Do not treat Prisma generation as fixed: `pnpm --filter @hrm/api prisma:generate` still exits 1 with the reported rename `EPERM` in both sandboxed and host-permission runs.

## Root cause and confidence

The confirmed environmental condition is that the generated Prisma Client directory and its target engine DLL live under a Microsoft Cloud Files reparse-point hierarchy inside the OneDrive repository. `fsutil reparsepoint query` reports tag `0x9000a01a` on the engine/client directory, and `0x9000e01a` on repository directories. The generated client directory is pinned locally (`attrib` showed `P` and no `U`), so this is not simply an unhydrated file.

A fresh, single generation failed when no API, Next.js, watcher, or other Node process was present. The same operation also failed outside the sandbox. This rules out an active Node process or sandbox policy as the immediate cause for those reproductions. A simultaneous two-command test after the change showed the lock rejecting one generator while the other independently failed on the same Cloud Files rename. Thus generator overlap is preventable, but it does not explain the standalone failure.

**The precise Windows component/process returning `EPERM` is not identifiable from the available environment.** Windows handle/module-owner tooling was unavailable; antivirus/Defender and OneDrive filter internals were not conclusively attributed. The best-supported root cause is the Cloud Files-backed destination denying Prisma's atomic replacement, rather than a proven named lock-holder. An isolated non-OneDrive generation has not yet been run, so that comparative confirmation remains outstanding.

## Evidence collected

- `apps/api/prisma/schema.prisma` uses the default `prisma-client-js` output.
- `prisma` and `@prisma/client` are both 6.19.3. The client resolves into `node_modules/.pnpm/.../.prisma/client` under the OneDrive repository.
- The existing generated client contains `schema.prisma`, `index.js`, and a 21 MB `query_engine-windows.dll.node`; its generated schema timestamp is newer than the source schema. Its embedded package hash matches the copied generated schema, and its runtime client version matches the installed packages.
- Before standalone generation attempts, `Win32_Process` inventory showed no `node.exe` processes. No unknown processes were stopped.
- Generation failures produced new temp names on each run, including `.tmp25860`, `.tmp23352`, `.tmp1560`, and `.tmp28148`, and always failed on rename to the existing DLL. These temp files were left untouched.
- Root `package.json` has no Prisma lifecycle hook. API build is the only build hook that explicitly generated Prisma Client; `dev-watch.cjs` also generated on every watcher startup. The watcher lock only protected duplicate API watchers and did not cover other wrapper-driven Prisma commands.

## Changes made

1. `apps/api/scripts/prisma.cjs`
   - Added `generate-if-needed`, which skips Prisma CLI invocation only when the existing client is complete, its embedded generated schema fingerprint is internally consistent, the source schema timestamp is not newer, and `prisma` / `@prisma/client` versions match.
   - Added a PID/token lock around wrapper-driven `generate` and `generate-if-needed` operations. Concurrent commands fail clearly instead of concurrently replacing the Windows engine. A stale lock is recovered only when its recorded process is no longer alive and its token is revalidated.
   - Explicit `generate` remains forceful, so schema changes still trigger Prisma's generator and surface the filesystem failure instead of silently using a stale client.
2. `apps/api/scripts/dev-watch.cjs`
   - Uses `generate-if-needed` after acquiring its existing watcher lock, avoiding native DLL replacement on routine API development restarts.
3. `apps/api/package.json`
   - API build uses `generate-if-needed` before Nest compilation, avoiding unnecessary replacement during builds when the generated client is already valid.

No Prisma schema, migration, dependency version, lockfile, environment file, or existing `dist-dev` contents were changed. The isolated dev-watch test copied source into `%TEMP%` so the repository's `apps/api/dist-dev` cleanup path was not exercised against the existing directory.

## Verification

| Command / check | Result |
|---|---|
| `pnpm --filter @hrm/api prisma:generate` after changes | Exit 1; EPERM rename to `query_engine-windows.dll.node` |
| Same Prisma generation with host permission | Exit 1; same EPERM rename |
| Two concurrent `pnpm --filter @hrm/api prisma:generate` commands | One refused with `Prisma Client generation is already running (PID …)`; the lock owner reached Prisma and failed with the same EPERM. Both exited 1. |
| `pnpm --filter @hrm/api exec node scripts/prisma.cjs generate-if-needed` | Exit 0; `Prisma Client is current; skipping generation.` |
| `pnpm --filter @hrm/api build` | Exit 0; current client skipped, Nest build completed |
| `pnpm --filter @hrm/api typecheck` | Exit 0 |
| `pnpm --filter @hrm/api test -- --runInBand` | Exit 0; 40 suites and 397 tests passed in 109.407 s |
| `node --check apps/api/scripts/prisma.cjs` | Exit 0 |
| `node --check apps/api/scripts/dev-watch.cjs` | Exit 0 |
| `git diff --check` | Exit 0; Git emitted CRLF conversion warnings only |

### API development startup-path test

The updated watcher was run from a separate temporary source copy with a synthetic `DATABASE_URL` pointing only to `127.0.0.1:1/hrm_isolated`, `PORT=4001`, and a test-only JWT value. It printed `Prisma Client is current; skipping generation.`, compiled with `Found 0 errors`, and started Nest module initialization. The API then correctly failed database startup with Prisma `P1001` because that isolated loopback port was intentionally unreachable; the watcher entered its restart policy. No healthy HTTP API endpoint was claimed. Only processes tied to this uniquely named temporary test path were stopped; no other Node process was affected.

## Remaining issue and safe next step

An explicit generation is still required after a Prisma schema change, dependency mismatch, or missing client artifact; that operation still fails in this OneDrive-backed checkout. Do not delete the existing engine or temp files and do not disable Windows protection. The safe comparative test is to make a **separate copy** of this modified checkout outside OneDrive (leave this copy intact), point its environment to an isolated non-production database only if needed, and run Prisma generation there. If generation succeeds in that separate workspace, use the non-OneDrive copy for development/builds. This report does not claim that workaround has already succeeded.

The current mitigation covers the routine case where an already valid generated client was being needlessly replaced by `dev` or `build`. It does not resolve the underlying Cloud Files rename denial for a required regeneration.
