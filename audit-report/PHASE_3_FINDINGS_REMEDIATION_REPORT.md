# Phase 3 Findings Remediation Report

**Review date:** 2026-11-21  
**Scope:** environment example completeness, Prisma Client platform freshness detection, and Node.js policy consistency.  
**Status:** Targeted code/config findings addressed in the current worktree; exact Linux and pinned-Node verification remains outstanding.

## Summary

The Phase 3 review identified missing required environment-variable names, a Prisma freshness check tied to the Windows engine filename, and conflicting Node runtime pins. The changes below address these findings without touching actual `.env` files, generating Prisma Client, using a database, or replacing any existing build output.

## 1. Environment example reconciliation

### Findings and changes

- `.env.example` now names `JWT_SECRET` (blank for an operator-supplied local-only value) and `NEXT_PUBLIC_URL` for local verification redirects. `JWT_SECRET` is required by API validation in every runtime; the prior example only had it commented out. The local value must not be reused in staging or production.
- `.env.production.example` now names the production-required `AUTH_COOKIE_SAME_SITE`, `ATTENDANCE_STORAGE_DIR`, and `ATTENDANCE_STORAGE_ENCRYPTION_KEY`. The cookie choice remains blank because the actual application/API domain topology is an owner deployment decision. The attendance key remains blank and must be generated/stored by its authorized owner; no key material was copied into the example.
- `.env.production.example` retains `NEXT_PUBLIC_API_BASE_URL` and `NEXT_PUBLIC_URL` as public build values and clarifies that they belong in Vercel, never alongside backend credentials in a `NEXT_PUBLIC_*` variable.
- Added `.env.staging.example` as a staging-specific name checklist. It uses `NODE_ENV=production`, `DEPLOYMENT_ENV=staging`, initial `PAYMENT_PROVIDER_MODE=disabled`, distinct blank storage/database/auth/email key fields, and clearly scoped Vercel Preview names. It deliberately leaves deployment-dependent values blank and keeps one-time bootstrap/demo variables out of long-running API config.
- The example templates contain no copied credentials or generated secrets. No actual `.env`, `.env.local`, `.env.production`, or other secret-bearing environment file was changed or read for values.

### Validation coverage

The current API validator requires production staging/production configuration for `DATABASE_URL`, `JWT_SECRET`, explicit deployment identity, exact HTTPS CORS, explicit cookie SameSite, paired email settings, both private storage paths/keys, and an explicit non-sandbox payment mode. A name-only check confirmed the required names are present in the relevant templates. Staging Vercel public variable names are listed separately from server-side credentials. Optional PayU, generic webhook, provisioning, and support settings remain conditional/optional rather than being assigned invented values.

## 2. Prisma Client freshness check

### Root cause

`apps/api/scripts/prisma.cjs` previously checked only `query_engine-windows.dll.node`. On Linux CI, Prisma generates a platform library such as `libquery_engine-debian-openssl-3.0.x.so.node`; the Windows-only check therefore returned false and caused `generate-if-needed` to regenerate the client unnecessarily.

### Fix

- Added `apps/api/scripts/prisma-platform.cjs`, which maps Prisma platform targets to their engine filename and confirms the file is a non-empty file.
- Updated `apps/api/scripts/prisma.cjs` to ask Prisma's installed `@prisma/get-platform` package for the current binary target, then check the matching Windows, Linux, or Darwin engine. Schema timestamp/hash and Prisma package-version checks remain in place. Unsupported targets or any incomplete state safely fall back to generation.
- Made the freshness check asynchronous to accommodate Prisma platform detection; the existing generate lock and CLI behavior remain in place.

### Focused tests

Added `apps/api/src/config/prisma-platform.spec.ts` for Windows DLL naming, Debian and musl Linux library naming, Darwin naming, unknown targets, existing non-empty Windows/Linux artifacts, and missing/empty/non-file engines.

## 3. Node.js and package-manager policy

- Added `.node-version` with Node `24.22.1`.
- Root `package.json` now requires Node `>=24.22.1 <25` and pnpm `>=10.5.2 <11`; `packageManager` remains exactly `pnpm@10.5.2`.
- `.github/workflows/ci.yml` now pins Node `24.22.1`, matching the Render staging pin and `.node-version`.
- Updated `audit-report/STAGING_DEPLOYMENT_GUIDE.md`, `audit-report/PRODUCTION_DEPLOYMENT_CHECKLIST.md`, and `audit-report/FINAL_PRODUCTION_GO_NO_GO.md` so active staging/production instructions use Node `24.22.1` and pnpm `10.5.2`. Vercel remains a Node `24.x` major-line selection.
- The checked-in Compose configuration provides PostgreSQL only; no Node Dockerfile or Node application container exists. Therefore there is no Docker Node version to reconcile, and the PostgreSQL service/image was not changed.
- Historical audit/build evidence retains the versions actually used when those commands ran. Those history documents were not rewritten to imply they had used the new pin.

## 4. Changed files and reasons

| File | Change |
|---|---|
| `.env.example` | Added required local `JWT_SECRET` name and local `NEXT_PUBLIC_URL`; secret remains blank. |
| `.env.production.example` | Added missing production cookie and attendance storage names; clarified Vercel public variable scope. |
| `.env.staging.example` | New staging-specific, no-secret environment name template with staging mode and Vercel/API separation. |
| `apps/api/scripts/prisma.cjs` | Uses Prisma's current binary target and matching engine path rather than a Windows-only filename. |
| `apps/api/scripts/prisma-platform.cjs` | New pure platform-to-engine mapping/presence helper. |
| `apps/api/src/config/prisma-platform.spec.ts` | Focused unit coverage for Windows, Linux, Darwin, missing/empty, and unknown engines. |
| `package.json` | Constrained supported Node/pnpm ranges while retaining the exact pnpm packageManager pin. |
| `.node-version` | New exact Node runtime policy file (`24.22.1`). |
| `.github/workflows/ci.yml` | Aligns hosted Linux CI to Node `24.22.1`. |
| `audit-report/STAGING_DEPLOYMENT_GUIDE.md` | Aligns Render/CI/runtime guidance and records that Compose has no Node runtime. |
| `audit-report/PRODUCTION_DEPLOYMENT_CHECKLIST.md` | Aligns CI/Render Node and pnpm instructions. |
| `audit-report/FINAL_PRODUCTION_GO_NO_GO.md` | Aligns the active runtime pin recommendation. |
| `audit-report/PHASE_3_FINDINGS_REMEDIATION_REPORT.md` | This implementation and verification record. |

All of these paths were already in a dirty worktree or are newly added deliverables; no unrelated work was removed or overwritten. The repository remains unstaged.

## 5. Verification results

| Check | Result |
|---|---|
| Focused Prisma platform Jest test | **PASS:** 1 suite, 8 tests. Command: `pnpm --filter @hrm/api exec -- jest --runInBand --no-cache src/config/prisma-platform.spec.ts`. |
| Focused ESLint for new spec | **PASS:** `pnpm --filter @hrm/api exec -- eslint src/config/prisma-platform.spec.ts`. An earlier attempt caught two forbidden CommonJS `require` imports in the test; the test now uses `createRequire` and lint passes. |
| API typecheck | **PASS, exit 0:** `pnpm --filter @hrm/api typecheck` (`tsc --noEmit`). |
| Prisma wrapper JavaScript syntax | **PASS:** `node --check apps/api/scripts/prisma.cjs` and `node --check apps/api/scripts/prisma-platform.cjs`. |
| Current platform detection | **PASS on this host:** Prisma reports target `windows`; the corresponding generated engine is present. This check only inspected metadata/files and did not generate or modify Prisma Client. |
| Environment name consistency | **PASS:** sanitized name-only checks confirm the required environment names are present in development, staging, and production examples. No values were printed. |
| Node configuration consistency | **PASS by static inspection:** root engine range, `.node-version`, CI, Render instructions and production checklist agree on the Node 24 policy; pnpm packageManager remains `10.5.2`. |
| `git diff --check` | **PASS.** Git emitted existing LF-to-CRLF working-copy warnings; no whitespace errors were reported. |

Both pnpm test/typecheck/lint invocations emitted an **engine warning** because this workstation is still running Node `24.22.0`, below the newly declared minimum `24.22.1`. Commands nevertheless exited successfully. Use Node `24.22.1` to verify the exact pinned runtime. No Linux build or hosted CI was run.

## 6. Remaining blockers and decision

- The exact Node `24.22.1` runtime has not been used locally; the test/typecheck/lint runs used Node `24.22.0` and emitted the expected engine warning.
- Linux engine detection is covered by safe filename/presence fixtures, but a Linux Prisma generation/build was not run. The prior Phase 2 report documents WSL/Docker/GitHub CI access blockers; no CI was triggered here.
- The current worktree remains extensively uncommitted. These changes are not an approved release candidate and were not staged.
- Environment names are complete, but actual staging/production URLs, domain-derived SameSite choice, CA, credentials, email provider, storage keys and payment settings remain owner/provider decisions. All corresponding secret example values remain blank or commented.
- Existing credential/log owner actions, staging database/infrastructure provisioning, migrations, bootstrap and integration tests remain outstanding as documented by Phases 1–5.

**Phase 3 findings: PARTIALLY RESOLVED.** The required template names, cross-platform Prisma engine freshness check, focused tests, and active Node/pnpm guidance are now corrected. Exact pinned-Node and Linux/hosted CI verification and the broader staging-readiness gates remain open.

## 7. Explicit non-actions

No actual environment files or secret values were changed, read or reported. No database was contacted; no migration, Prisma generation, seed or bootstrap ran. No build output directory was overwritten. No external infrastructure, deployment, commit, push, staging, reset, stash or cleanup operation was performed.
