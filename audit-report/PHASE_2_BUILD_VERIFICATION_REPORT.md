# Phase 2 — Production Build and CI Verification

Date: 2026-11-20
Repository: `C:\Users\akash\OneDrive\Desktop\HRM software`
Decision: **Linux/hosted CI and web production build evidence remain outstanding.** The API production build succeeded in an isolated temporary copy; the web production build did not.

## 1. Safety and Build Environment

- Current project is Windows PowerShell with Node `v24.22.0`, pnpm `10.5.2`, and Next.js `15.5.28`.
- The existing `apps/api/dist`, `packages/shared/dist`, and all pre-existing `apps/web/.next*` directories were preserved. No build ran against those directories.
- To isolate API's `nest build` (`apps/api/nest-cli.json` has `deleteOutDir: true`) and shared/Web outputs, I created a temporary workspace copy under the system temp directory. It excluded `.git`, audit reports, `node_modules` from the source tree, `.next*`, API/shared `dist`, private storage, all `.env*` files, `.dev-account*`, logs, local staging credentials, certificates, and database backup artifacts. It contains no real environment values or credentials. No temp files or outputs were removed after the runs.
- `pnpm install --offline --frozen-lockfile` in the temp copy exited 1 because the local store lacked a locked Prettier tarball. `pnpm install --frozen-lockfile` then exited 0 using pnpm 10.5.2 and completed with 853 packages; output showed packages reused from the store and no package downloads. No source worktree files were changed by installation.
- Build-time `DATABASE_URL` in the temp copy was a dummy loopback placeholder used only for Prisma CLI parsing/generation/validation. No process connected to a database. Web builds used a non-routable HTTPS placeholder API origin. Neither value is recorded here.

## 2. Windows Next.js `spawn EPERM` Diagnosis

The web build failure was reproduced in the isolated copy, so it is independent of existing `.next` directory locks or contents:

1. `pnpm --filter @hrm/web build` with a new temp-only output directory failed at “Creating an optimized production build” with `spawn EPERM`.
2. A simple `node` child-process execution succeeded, showing Node can start a basic child process.
3. A temp-only observer that reported only worker module basename and error code identified Next's failing worker launch as `child_process.fork()` of `processChild.js`, with `EPERM`.
4. A minimal standalone Node `child_process.fork()` test in the same temp directory also failed with `EPERM`.

This confirms a host process-fork restriction/policy in the current Windows environment. It does not identify which OS control or security product enforces it. `Get-MpComputerStatus` was unavailable, so antivirus status could not be verified. WSL and Docker commands were unavailable. No security product was disabled and no Next worker configuration was changed. The project does not have a confirmed code/configuration defect that can safely fix a host-level denial; run the build on an approved Windows host that permits Node worker forks or on Linux CI.

Existing web outputs (including `.next-production` and numerous backup/build directories) were excluded from the temp copy and were not overwritten. A successful Windows web build was **NOT obtained**.

## 3. Isolated Production Build Results

| Stage | Command / environment | Result |
|---|---|---|
| Shared package | `pnpm --filter @hrm/shared build` | Exit 0, but the source copy contained an old ignored `tsconfig.tsbuildinfo` while its `dist` was excluded, so TypeScript emitted no output. This was a temp-copy incremental-cache artifact, not accepted as build evidence. |
| Clean shared output | `pnpm --filter @hrm/shared exec tsc -p tsconfig.json --tsBuildInfoFile .tsbuildinfo-phase2-clean` | Exit 0; verified `packages/shared/dist/index.js` and `index.d.ts` were emitted in the temp copy. Existing shared output in the project was untouched. |
| Prisma Client | `pnpm --filter @hrm/api prisma:generate` | First attempt exited 1 while trying to retrieve the Prisma schema-engine checksum through the configured unavailable proxy. Retried with `PRISMA_SCHEMA_ENGINE_BINARY` and `PRISMA_QUERY_ENGINE_LIBRARY` pointed at the already-installed 6.19.3 Windows engine binaries in the temp dependencies; generation succeeded and wrote the client only into the temp copy. No database was contacted. |
| API production build | `pnpm --filter @hrm/api build` | **PASS, exit 0** in the temp copy. `generate-if-needed` reported the generated client current; Nest build completed. Its `deleteOutDir` affected only the new temp `apps/api/dist`. |
| Web production build | `pnpm --filter @hrm/web build` | **FAIL, exit 1** in the temp copy with `spawn EPERM` from Next worker `processChild.js`. Reproduced with separate temp-only output directories. |

The first isolated API build attempt exited 1 with `TS2307` for `@hrm/shared` because the copied stale TypeScript build-info file caused the first shared build to skip emission. After running the clean shared compile above, the API build passed. No project output was involved.

The temp copy uses the current worktree's application source and package manifests. The API success is a real Windows build result, not Linux/hosted CI evidence.

## 4. Full Local Verification Results

Commands were run in the isolated temp workspace unless stated otherwise. No database or external payment/email service was used.

| Check | Command | Result |
|---|---|---|
| API typecheck | `pnpm --filter @hrm/api typecheck` | **PASS, exit 0** |
| Web typecheck | `pnpm --filter @hrm/web exec tsc --noEmit --incremental false` | **PASS, exit 0** |
| Shared typecheck | `pnpm --filter @hrm/shared typecheck` | **PASS, exit 0** |
| API tests | `pnpm --filter @hrm/api test -- --runInBand` | **PASS, exit 0; 48 suites / 470 tests** |
| API lint | `pnpm --filter @hrm/api lint` | **PASS, exit 0; 0 errors / 287 warnings** |
| Web lint | `pnpm --filter @hrm/web lint` with placeholder HTTPS API origin | **PASS, exit 0; 0 errors / 42 warnings**; Next reports that `next lint` is deprecated for Next 16. |
| Prisma schema validation | `pnpm --filter @hrm/api prisma:validate` with local engine and dummy loopback URL | **PASS, exit 0**; Prisma reported schema valid. No database connection. |
| Git whitespace check | `git diff --check` in the project worktree | **PASS, exit 0**; Git printed existing LF-to-CRLF conversion warnings. |

Lint warnings were inspected at the category level. API warnings include `no-explicit-any` in tests and unused imports/variables. Web warnings include unused imports/variables, hook dependency warnings, and raw `<img>` optimization warnings. The lint commands pass; no warnings were changed because this phase found no build-blocking lint defect and changing hook dependencies or image loading can alter runtime behavior. Triage those warnings in focused follow-up changes. The `next lint` deprecation should be addressed before upgrading to Next.js 16.

## 5. CI Workflow Review

`.github/workflows/ci.yml` is a Linux workflow on `ubuntu-24.04`, triggered only by push or pull request to `staging`. It pins Node `24.22.0` and pnpm `10.5.2`, installs OpenSSL 3, performs frozen workspace install, builds the shared package, generates Prisma Client, checks Prisma's Debian/OpenSSL 3 target, builds Nest API and Next web, runs API/web typechecks, API/web lint, and the API unit suite. The API build command itself runs `generate-if-needed` before `nest build`.

The workflow does not explicitly run `prisma:validate`; local schema validation passed in this phase, and Prisma generation also validates the schema. The workflow defines a loopback CI `DATABASE_URL` but has no PostgreSQL service. The inspected pipeline steps do not start the API or make a database connection. No hosted workflow was triggered, and there is no hosted Linux build result for this worktree.

## 6. Failures and Remaining Blockers

1. **Web build blocker:** the current Windows host denies Node `child_process.fork()` with `EPERM`; build remains unsuccessful. Do not change Next worker settings or disable security software as a guess. Use an approved Linux runner or have the host administrator investigate the process policy.
2. **Linux evidence missing:** WSL and Docker are unavailable. Hosted GitHub CI was not triggered, as requested. Obtain a successful Linux build on the reviewed release SHA before staging.
3. **CI dependency fetch:** clean Prisma generation in the temp workspace required explicitly selecting the already-installed local schema/query engine binaries because the configured proxy refused the binary checksum request. The GitHub Actions workflow has network access to Prisma binaries configured by its runner environment, but this phase did not verify that hosted step.
4. **Lint warnings:** 287 API and 42 web warnings remain; they are non-fatal, but hook warnings and the deprecated `next lint` script deserve separate review.
5. **Prisma schema validation is not an explicit CI step.** Consider adding one so CI records the dedicated validation check rather than relying on generation's schema parsing.

## 7. Files Changed and Explicit Non-Actions

Only `audit-report/PHASE_2_BUILD_VERIFICATION_REPORT.md` was created in the project. No package script, CI workflow, Next configuration, Prisma schema, generated output, environment file, or application source was changed. All build artifacts and install state were confined to the new temp workspace; it remains available for review and was not cleaned up.

No database was accessed; no migration, seed, or bootstrap ran; no deployment or hosted CI was initiated; no secret value was written to this report; no commit, push, reset, stash, or cleanup was performed. The original worktree and existing generated output remain preserved.

**Build status:** API production build **PASS (isolated Windows temp copy)**; web production build **FAIL (host process fork denied)**; Linux production build **NOT RUN**; hosted CI **NOT RUN**.

---

# Phase 2 continuation — Linux build availability and CI evidence

Review date: 2026-11-20. This section supplements the original Phase 2 results above. It does not replace prior results or claim a new build/test run.

## Safe Linux execution options checked

| Option | Check performed | Result |
|---|---|---|
| WSL | `wsl --status` | **Unavailable to this process.** Windows returned `E_ACCESSDENIED` while enumerating distributions. No distro or Linux build could be run. Exact missing prerequisite: WSL distribution/service access must be enabled by the machine owner/administrator, or use an authorized external Linux runner. |
| Docker Desktop Linux engine | `docker info --format 'Docker server {{.ServerVersion}}'` | Docker CLI exists, but the Linux engine named pipe returned permission denied (exit 1). Exact missing prerequisite: access to a running Docker Desktop Linux engine for this Windows user. No container was started. |
| `act` local GitHub Actions runner | `Get-Command act` | `act` is not installed. Installing it was not attempted. Even if installed, Docker engine access is currently unavailable. |
| GitHub Actions | Read-only `gh auth status` and `gh run list --workflow ci.yml --limit 5 --json databaseId,status,conclusion,createdAt,headSha` | The saved GitHub CLI authentication is invalid and the GitHub API request cannot connect through the configured proxy. No remote run status could be retrieved and no workflow was triggered. Reauthenticate the CLI with the authorized repository account and restore approved network access to inspect run history. |
| Other workflow files | `rg --files .github` | The only project workflow is `.github/workflows/ci.yml`; no alternate hosted CI workflow was found. |

No GitHub Actions run was triggered. The workflow has only `push` and `pull_request` triggers for branch `staging`; there is no `workflow_dispatch` manual trigger. A verified run therefore requires an authorized push/PR event after the owner has reviewed and approved the exact release changes. Do not create such an event merely to run this audit.

## Exact CI build/test path and prerequisites

Workflow: `.github/workflows/ci.yml`, job `linux-build-test`, runner `ubuntu-24.04`, 30-minute timeout. It uses Node `24.22.0`, Corepack pnpm `10.5.2`, and installs OpenSSL 3. Required prerequisites are GitHub Actions access to the repository, network access for locked pnpm packages and Prisma engine downloads, and an available Linux runner. It does not provision PostgreSQL; it sets a loopback placeholder `DATABASE_URL` for tooling/tests. The defined steps do not connect to a database.

The exact relevant commands, in order, are:

```bash
corepack enable
corepack prepare pnpm@10.5.2 --activate
sudo apt-get update
sudo apt-get install --yes openssl
pnpm install --frozen-lockfile
pnpm --filter @hrm/shared build
pnpm --filter @hrm/api prisma:generate
pnpm --filter @hrm/api exec prisma -v
pnpm --filter @hrm/api build
pnpm --filter @hrm/web build
pnpm --filter @hrm/api typecheck
pnpm --filter @hrm/web typecheck
pnpm --filter @hrm/api lint
pnpm --filter @hrm/web lint
pnpm --filter @hrm/api test --runInBand
```

The workflow additionally checks that `packages/shared/dist/index.js` and `index.d.ts` exist, confirms Prisma's computed target is `debian-openssl-3.0.x`, and uploads `ci-logs/` only on failure. `pnpm --filter @hrm/api build` runs the package's `generate-if-needed` wrapper and then `nest build`; the latter deletes `apps/api/dist` inside the CI workspace. That is safe on the ephemeral runner and must not be run against the existing worktree output. There is no explicit Prisma validate step, so the current workflow will not report a standalone validation command/result.

## Build and verification results (evidence boundary)

These results are carried forward from the prior isolated Phase 2 run in the report above, which used the current worktree source in a temporary workspace. They were **not rerun in this continuation**:

| Check | Recorded result | Evidence boundary |
|---|---|---|
| Shared package | **PASS, exit 0** using isolated direct TypeScript compilation; emitted `dist/index.js` and `dist/index.d.ts`. The ordinary package build initially skipped output because the temporary copy contained stale `tsconfig.tsbuildinfo`; that first result was not accepted. | Windows temporary copy, not Linux CI. |
| Prisma Client generation | **PASS** after selecting already-installed Prisma 6.19.3 engine binaries in the temporary copy; no database connection. | Windows temporary copy. CI downloads Linux engine binaries on its runner. |
| API production build | **PASS, exit 0** with shared package built and Prisma client current. | Windows temporary copy; not Linux evidence. `nest build` ran only in temp because `deleteOutDir` is enabled. |
| Web production build | **FAIL, exit 1** with Next worker `child_process.fork()` returning `EPERM`. | Windows temporary copy. Linux build remains unverified. |
| API tests | **PASS, exit 0; 48 suites / 470 tests.** | Earlier temporary workspace snapshot. |
| API typecheck | **PASS, exit 0.** | Earlier temporary workspace snapshot. |
| Web typecheck | **PASS, exit 0.** | Earlier temporary workspace snapshot. |
| Shared typecheck | **PASS, exit 0.** | Earlier temporary workspace snapshot. |
| Prisma schema validation | **PASS, exit 0**, with a dummy loopback URL and local engine; schema valid. | Earlier temporary workspace; no database connection. |
| API lint | **PASS; 0 errors / 287 warnings.** | Earlier temporary workspace snapshot. |
| Web lint | **PASS; 0 errors / 42 warnings.** | Earlier temporary workspace snapshot; Next 15.5.28 emitted a deprecation warning for `next lint` anticipating Next 16. |
| `git diff --check` | **PASS, exit 0** in the current worktree during this continuation. | Current worktree; existing Git LF-to-CRLF warnings are not whitespace-check failures. |

## Environment/version details

Current local tools report Windows Node `v24.22.0`, pnpm `10.5.2`, and Next.js `15.5.28`. These match the versions recorded by the previous isolated run and the CI's Node/pnpm pins. This does not establish Linux compatibility. No environment values or secrets were read into this report. The dummy loopback database URL from the previous isolated checks was tooling-only; no connection occurred.

## Remaining blockers and next safe steps

1. **Linux build evidence is still missing.** The safest path is the existing ephemeral GitHub Actions runner after an authorized PR/push to `staging`; first restore authorized GitHub CLI/network access for read-only run inspection. An approved Linux runner or restored WSL/Docker access are alternatives. Do not bypass Windows process policy.
2. **No fresh hosted CI result exists.** The project workflow appears configured to build shared, Prisma, API, and web in order, but cannot be declared successful until an authorized run finishes on the reviewed commit and its job logs show all steps passing.
3. **Windows web build still fails** due the reproduced fork `EPERM`; no worker setting or security control was changed.
4. **Prior lint warnings remain:** 287 API and 42 web warnings. `next lint` has a deprecation warning under the installed Next version; convert only after a confirmed CLI-compatible change and rerun CI.
5. **CI lacks an explicit Prisma schema validation step.** Add one only in a reviewed implementation change; generation currently parses the schema but does not produce the requested standalone validation evidence.
6. **The broad worktree remains unreviewed for release selection** as detailed in `PHASE_3_WORKTREE_REVIEW_REPORT.md`. The credential candidates, migration rehearsal, production environment template gaps, and staging readiness blockers recorded in prior audits remain outstanding.

No source or CI configuration was changed by this continuation. No hosted CI was triggered; no database, migration, seed, bootstrap, deployment, paid resource, or secret was used. No staging, cleanup, or Git history operation was performed.

## Current pinned-Node verification addendum (2026-11-21)

This addendum records a fresh check after Phase 3 aligned the repository to Node `24.22.1` and pnpm `10.5.2`. It supersedes the earlier environment statement above that described Node `24.22.0` as matching the CI pin.

### Installed tool versions

- `node --version`: **v24.22.0**. `Get-Command node -All` resolves to `C:\Program Files\nodejs\node.exe`. Node **24.22.1 is unavailable** in the current shell; no version manager (`nvm`, `fnm`, or `volta`) is installed.
- `pnpm --version`: **10.5.2**, matching the pinned package-manager version.
- The repository requires Node `>=24.22.1 <25`; pnpm therefore emitted the expected unsupported-engine warning for each invocation below.

### Safe checks run on Node 24.22.0

These checks are supplemental evidence only; they do **not** satisfy the requested exact Node 24.22.1 verification. Typechecks used `--noEmit`; the focused Jest run used `--no-cache`. No build command was run and no existing build output was overwritten.

| Check | Command | Result |
|---|---|---|
| API typecheck | `pnpm --filter @hrm/api typecheck` | **PASS, exit 0** |
| Web typecheck | `pnpm --filter @hrm/web typecheck` | **PASS, exit 0** |
| Shared typecheck | `pnpm --filter @hrm/shared typecheck` | **PASS, exit 0** |
| Prisma platform detection | `pnpm --filter @hrm/api exec -- jest --runInBand --no-cache src/config/prisma-platform.spec.ts` | **PASS, exit 0; 1 suite / 8 tests** covering Windows, Debian and musl Linux, Darwin, unknown targets, and engine artifact presence |

All four checks ran on Windows Node `v24.22.0` with pnpm `10.5.2`; each pnpm invocation reported the engine mismatch. They have not been rerun on Node `24.22.1`.

### Manual Node 24.22.1 installation steps (not performed)

For Windows x64, download the exact MSI from the [official Node.js v24.22.1 release archive](https://nodejs.org/download/release/v24.22.1/). Before installing, verify its SHA-256 against the signed release checksum: `3bda4baf1ee709b33cf920dd633106ddb23951e322bff9c03ec9f64ab8981b01` for `node-v24.22.1-x64.msi`. Then:

1. Close open terminals and download `node-v24.22.1-x64.msi` from the official archive above.
2. In PowerShell, run `Get-FileHash .\node-v24.22.1-x64.msi -Algorithm SHA256` and compare the output to the checksum above. Stop if it differs.
3. Run the MSI interactively and follow its prompts. This installs/updates the system Node.js installation; ask the machine administrator if installation is restricted.
4. Open a new PowerShell window and verify `node --version` returns `v24.22.1` and `pnpm --version` returns `10.5.2`. If Corepack does not expose the pinned pnpm, run `corepack prepare pnpm@10.5.2 --activate`, then verify again.
5. Rerun the four safe checks in the table above. This is a manual next step; no installer or package-manager activation was run by this review.

### Linux and hosted CI capability

The current `.github/workflows/ci.yml` defines an Ubuntu 24.04 job pinned to Node `24.22.1` and pnpm `10.5.2`. It builds the shared package, generates Prisma Client and checks the Debian OpenSSL 3 target, builds API and web, runs API/web typechecks and lint, and runs API unit tests. This workflow **could provide Linux evidence only after it is reviewed and included in an approved branch update**: its triggers are push and pull request to `staging`; it has no `workflow_dispatch`. In the current worktree the workflow is untracked, no hosted run was triggered, and no Linux build result exists. A successful future run must be checked on the exact reviewed release revision; the workflow definition alone is not build evidence.

### Blockers and non-actions

- Exact pinned Node 24.22.1 checks remain outstanding until the owner installs/selects that runtime and reruns them.
- Linux production build and hosted CI remain **NOT VERIFIED**. The Windows web production build remains **FAIL** with the previously recorded `spawn EPERM`.
- No database or external resource was accessed. No migration, deployment, build, source/configuration change, Git staging, commit, push, or destructive Git operation occurred during this addendum.
