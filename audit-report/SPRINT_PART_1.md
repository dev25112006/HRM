# Release Sprint — Part 1: API Production Build Diagnosis

Date: 2026-11-18  
Repository: `C:\Users\akash\OneDrive\Desktop\HRM software`  
Branch / HEAD: `staging` / `3e34316b6dd991e02eee89b8e03b6366457e7041`

## Summary

The API build has two Windows file-lock failures with distinct evidence:

1. **Prisma EPERM is confirmed to be caused by the running API process holding the generated query-engine DLL.** PID `2192` owns the listener on port `4000`. A read-only module query reported `query_engine-windows.dll.node` loaded from this repository's `node_modules/.pnpm/@prisma+client@6.19.3.../node_modules/.prisma/client` directory. Prisma generation tries to rename a temporary DLL onto that loaded destination, which Windows will not replace while it is mapped.
2. **Nest EBUSY is consistent with cleaning/rebuilding the active output directory.** `apps/api/nest-cli.json` sets `compilerOptions.deleteOutDir: true`; the prior direct Nest compile failed while unlinking `apps/api/dist/settings/personal-settings.dto.js.map`. That file exists, is not read-only, and is in the generated output directory. This makes an in-place build unsafe while an API process may be using that output.

The direct handle owner for the `.map` file could not be established. The repository is under OneDrive; OneDrive and Microsoft Defender processes are running. These are possible additional file-lock contributors, but their presence does not prove they caused EBUSY. Local handle inspection is limited: no Sysinternals `handle.exe`/Process Explorer command was available; `openfiles /query /fo csv` reported local open-file tracking disabled and access denied. A WMI/CIM process metadata query was denied. No process was stopped and no generated file was deleted.

## Inspected configuration and versions

- `apps/api/package.json`: `build` is `node scripts/prisma.cjs generate && nest build`; `start` and `start:prod` execute `node dist/main`.
- The Prisma wrapper loads the repository `.env`, sets its working directory to `apps/api`, and spawns the installed Prisma CLI. It does not introduce parallel generation itself.
- `@prisma/client` and `prisma` are both pinned to **6.19.3** in the API package; no version change is warranted.
- `prisma/schema.prisma` uses `provider = "prisma-client-js"` with the default generated output (the shared pnpm `node_modules/.prisma/client`). Prisma version output identifies the Windows Node-API query engine (`libquery-engine`, `windows`, x64). No custom engine type or generator output is configured.
- `apps/api/nest-cli.json` enables output deletion before build. `apps/api/tsconfig.json` emits CommonJS JS and source maps under `dist`, with `src` as root; `tsconfig.build.json` excludes specs.
- Root `build` uses `pnpm -r build`; workspace dependency ordering is expected to build `@hrm/shared` ahead of `@hrm/api`. For this diagnosis, shared was also built explicitly and successfully immediately before the direct API package build.
- Existing `apps/api/dist` contains generated module directories with timestamps from 2026-11-18 18:36. The failing personal-settings map existed, was writable, and had a timestamp of 18:33.
- Prisma client directory contains the generated 21,182,976-byte engine DLL plus multiple old same-sized `.tmp` engine files timestamped 2026-11-13. The latest failed attempt left `.tmp53952` (same size/timestamp as the other temporary engines). These files were observed only and **not deleted**.

## Process and environment evidence

- PID `2192`: Node at `C:\Program Files\nodejs\node.exe`, started 2026-11-18 18:55:16; owns `0.0.0.0:4000`; its loaded modules included the generated Prisma query-engine DLL from this repository.
- PID `44876`: Node at `C:\Program Files\nodejs\node.exe`, started 2026-11-17 13:53:46; owns ports `3000` (`0.0.0.0` and IPv6); query-engine module was not found in its loaded module list.
- Process command lines were not read or printed, to avoid exposing environment values. CIM denied process metadata access, so the port and loaded DLL establish PID 2192 as the API process using this checkout's generated client without relying on command-line output.
- Node.js `v24.22.0`, pnpm `10.5.2`, Prisma and Prisma Client `6.19.3`; Windows x64.
- OneDrive and Microsoft Defender processes are present. No antivirus event/log entry proving a lock was inspected. The repo is physically beneath the OneDrive directory; that alone does not establish OneDrive caused the failure.

## Exact build checks in this task

### Shared package first

Command:

```text
pnpm --filter @hrm/shared build
```

Result: **PASS**

```text
> @hrm/shared@0.1.0 build ...\packages\shared
> tsc -p tsconfig.json
```

Exit code: 0.

### Actual API production build

Command:

```text
pnpm --filter @hrm/api build
```

Result: **FAIL during Prisma Client generation; Nest compilation did not run.**

```text
> @hrm/api@0.1.0 build ...\apps\api
> node scripts/prisma.cjs generate && nest build
Prisma schema loaded from prisma\schema.prisma
Error:
EPERM: operation not permitted, rename
'...query_engine-windows.dll.node.tmp53952'
-> '...query_engine-windows.dll.node'
ERR_PNPM_RECURSIVE_RUN_FIRST_FAIL
Exit status 1
```

The omitted absolute prefix is the installed Prisma Client path in the authoritative repository shown above. It is the same destination file loaded by API PID 2192. No secret/environment values were printed.

### Earlier direct Nest compile

From the prior verification attempt, `pnpm exec nest build` failed with:

```text
Error EBUSY: resource busy or locked, unlink
'...\apps\api\dist\settings\personal-settings.dto.js.map'
```

This Part 1 did not retry Nest compile because the currently active API must not be interrupted and `deleteOutDir: true` would clean the generated `dist` tree. No additional build failure was induced.

## Remediation decision and approval needed

No code/config change is justified yet: both failures arise from trying to replace in-use/generated output while the API is active in the same checkout. Changing Prisma versions, deleting temporary engine files, or disabling output cleanup would be unnecessary and could hide stale build artifacts.

To complete the requested clean production build, approval is needed for both actions below:

1. Gracefully stop **Node PID 2192 only**. Evidence: it owns API port 4000 and has this checkout's Prisma query-engine DLL loaded. This will interrupt the running API until restarted.
2. Permit the API build to regenerate `apps/api/dist`. Nest CLI is configured with `deleteOutDir: true`, so its clean build will remove and recreate that generated output. The previous `.map` EBUSY is why this needs explicit approval. Source files and database data are outside the clean target. Prisma temporary `.tmp*` files will not be manually deleted.

After approval, sequence: stop only PID 2192 gracefully; run `pnpm --filter @hrm/shared build`; run `pnpm --filter @hrm/api build`; record whether Prisma generation and Nest compilation both pass; restart/verify API only if separately authorized. If either lock persists after the confirmed API process is stopped, stop again and identify the remaining owner before changing or deleting anything.

## Change boundary

This diagnosis changed no application source, dependency version, schema, migration, or generated output cleanup. It added only this report. No database operation, migration, commit, push, or deployment occurred.
