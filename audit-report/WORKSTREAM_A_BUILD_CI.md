# Workstream A — Build, CI and Code Quality

Date: 2026-11-19  
Result: **PARTIAL** — local builds and checks mostly pass; current registry audits and a hosted GitHub Actions run remain unavailable.

## Executive summary

- The shared package build, API production build, and web production build succeeded. The API build generated Prisma Client 6.19.3 and completed Nest compilation. The web build completed all 61 static pages in an isolated output directory.
- API, web, and shared typechecks passed. The full API unit suite passed (40 suites / 370 tests). No database or browser integration test was run.
- API lint exits 0 with 261 warnings; web lint exits 0 with 40 warnings plus Next's `next lint` deprecation notice. I removed four clear unused bindings/imports from already modified source files. Broader lint debt remains.
- The Windows API Prisma build failure did not reproduce: the production build now passes without terminating processes or deleting files. Prisma's separate `-v` diagnostic fails to spawn the schema engine inside the sandbox with `EPERM`, then succeeds outside it. This identifies an execution restriction for that diagnostic but does not identify the prior DLL rename lock holder.
- CI had a confirmed false-green risk: `pnpm ... | tee ...` steps could report success when pnpm failed. The workflow now specifies Bash explicitly, which enables GitHub's `-e -o pipefail` invocation for run steps. It also pins supported Node 24, adds lint steps, and disables checkout credential persistence.
- Current `pnpm audit` and `pnpm audit --prod` both fail before returning advisory data because the configured local proxy at `127.0.0.1:9` refuses the registry connection. Earlier audit evidence reports three high development findings for `picomatch`; the current GitHub Advisory still describes versions through 4.0.7 as affected, and npm still lists 4.0.7 as latest. No dependency override or lockfile change was made.
- The workflow was statically parsed and formatted, but was not triggered. It is not possible to claim a GitHub-hosted run from this uncommitted worktree.

## Initial worktree and preservation

The worktree was already substantially dirty before this workstream. At final inspection, `git status --short` reported **52 modified, unstaged paths and 42 untracked paths; 0 staged paths**. The earlier Parts 1–9 source changes, migration, CI workflow, dependencies and reports were preserved. No commit, push, deployment, migration, database operation, or destructive cleanup occurred.

Files changed by this workstream:

- `.github/workflows/ci.yml` — fixed pipeline failure propagation, moved CI to supported Node 24, disabled checkout credential persistence, and added API/web lint steps.
- `apps/api/src/platform/platform.service.ts` — removed the unused `ResendProvisionedAdminCredentialsDto` import.
- `apps/web/src/components/navigation/HrNav.tsx`
- `apps/web/src/components/navigation/OrganizationNav.tsx`
- `apps/web/src/components/navigation/PlatformNav.tsx` — removed unused `user` destructuring while retaining the `useAuth()` loading state.
- `audit-report/WORKSTREAM_A_BUILD_CI.md` — this report.

No package manifest or lockfile was changed in this workstream. Next build output was isolated in `.next-workstream-a-final-20261119`; Next's temporary edits to `apps/web/tsconfig.json` and `apps/web/next-env.d.ts` were restored from byte-for-byte pre-build copies. No environment file values were printed. Next reported that `.env.local` was present and loaded during the build.

## Builds and typechecks

| Command                                                                                                                  | Exit | Evidence / limitation                                                                                                                                                                           |
| ------------------------------------------------------------------------------------------------------------------------ | ---: | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `pnpm --filter @hrm/shared build`                                                                                        |    0 | TypeScript build passed. `packages/shared/dist/index.js` and `index.d.ts` exist and match the current source contract (`HealthResponse`, `APP_NAME`, `API_VERSION`).                            |
| `pnpm --filter @hrm/shared typecheck`                                                                                    |    0 | Passed.                                                                                                                                                                                         |
| `pnpm --filter @hrm/api build`                                                                                           |    0 | Prisma Client 6.19.3 generated, then `nest build` completed. `apps/api/dist/main.js` and compiled `listSubscriptionsPage` output exist. No database connection or migration occurred.           |
| `pnpm --filter @hrm/web build` in the default sandbox                                                                    |    1 | Next 15.5.28 failed at worker creation with `spawn EPERM`. Output directory was `.next-workstream-a-20261119`; no `BUILD_ID` was produced.                                                      |
| `pnpm --filter @hrm/web build` with approved host execution and `HRM_NEXT_DIST_DIR=.next-workstream-a-20261119-approved` |    0 | Production compile, type validation, and tracing completed; all 61 static pages/routes generated. `BUILD_ID` exists. Next's temporary TypeScript config edits were restored.                    |
| `pnpm --filter @hrm/web build` with approved host execution and `HRM_NEXT_DIST_DIR=.next-workstream-a-final-20261119`    |    0 | Final current-source rerun completed compile, type validation, tracing, and all 61 static pages/routes. `BUILD_ID` exists; `apps/web/tsconfig.json` and `apps/web/next-env.d.ts` were restored. |
| `pnpm --filter @hrm/api typecheck`                                                                                       |    0 | Passed after the code-quality cleanup.                                                                                                                                                          |
| `pnpm --filter @hrm/web typecheck`                                                                                       |    0 | Passed after the code-quality cleanup.                                                                                                                                                          |

The sandbox/host difference establishes that the web `spawn EPERM` is an execution-boundary issue in this run. The hosted Linux build remains a separate check; a previous Part 9 Linux snapshot built with Node 20, while the current CI workflow is now pinned to Node 24.

## Prisma Windows EPERM / EBUSY investigation

- Current local versions: Node `v24.22.0`, pnpm `10.5.2`, Prisma and `@prisma/client` `6.19.3`. `corepack pnpm --version` resolved pnpm `10.5.2` under Node 24 when run with approved host execution.
- `pnpm --filter @hrm/api build` completed Prisma generation and Nest compilation with exit 0. The earlier `query_engine-windows.dll.node` rename failure is therefore **not currently reproducible**. No process was stopped and no generated engine/client file was removed.
- `pnpm --filter @hrm/api exec prisma -v` inside the restricted sandbox exited 1 because it could not spawn `schema-engine-windows.exe` (`spawn EPERM`). The same diagnostic with approved host execution exited 0 and reported `Computed binaryTarget: windows`, x64, and Prisma 6.19.3. This distinguishes a sandbox process-launch restriction for the diagnostic from a damaged Prisma installation.
- The prior DLL rename lock's holder was not identified. Earlier reports and this environment show long-lived Node processes, but no `handle.exe`/`handle64.exe` was available to map the failed file to a process. The current API build succeeding without intervention points to transient contention, but that cause is **not proven**. Do not terminate a process based only on its name or age.

## Lint and warning review

| Command                       | Exit | Current result                                                                                                                                                                                                    |
| ----------------------------- | ---: | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `pnpm --filter @hrm/api lint` |    0 | 261 warnings, 0 errors. Warnings are mostly `no-explicit-any` in existing controllers/services/spec mocks, plus unused declarations in other modules.                                                             |
| `pnpm --filter @hrm/web lint` |    0 | 40 warning occurrences. Categories include unused values/imports, four missing `load` effect dependencies, and `<img>` performance recommendations. `next lint` also reports deprecation for a future Next major. |

The four unused bindings removed in this workstream were identified in modified files. Remaining hook dependency warnings include `apps/web/src/app/leave/balances/page.tsx`, `apps/web/src/app/platform/admin-invitations/page.tsx`, `apps/web/src/app/platform/audit-logs/page.tsx`, and `apps/web/src/app/platform/users/page.tsx`. These can indicate stale closures, but those screens were not changed here; fix them with behavior-specific tests rather than mechanically suppressing the rule. The image warnings need a separate review of avatar/evidence sources and image-host configuration. No broad lint cleanup was attempted.

No new unsafe TypeScript cast or `any` was introduced by this workstream.

## Dependency advisories

Fresh commands:

| Command             | Exit | Result                                                                                                              |
| ------------------- | ---: | ------------------------------------------------------------------------------------------------------------------- |
| `pnpm audit`        |    1 | Registry endpoint refused by configured proxy: `ECONNREFUSED 127.0.0.1:9`; pnpm returned no current audit response. |
| `pnpm audit --prod` |    1 | Same proxy refusal; no current production-only audit result.                                                        |

The last successful full audit evidence in `DEVELOPMENT_DEPENDENCY_SECURITY.md` records three high affected-version findings for development-only `picomatch` versions `2.3.2`, `4.0.4`, and `4.0.7`; the last successful production-only audit recorded no known vulnerabilities. Those are historical results, not fresh results for this review. The [GitHub advisory GHSA-fc5q-39xc-vjpf](https://github.com/advisories/GHSA-fc5q-39xc-vjpf) remains high and describes the ReDoS as affecting picomatch through 4.0.7; npm currently lists [picomatch 4.0.7 as latest](https://www.npmjs.com/package/picomatch). No patched version was identified, so I did not add an override, suppress an advisory, or change the lockfile.

This is development tooling, not a production dependency path per the prior audit. It can still be exercised by CI/build tooling processing attacker-controlled patterns. The CI workflow has no secrets, limits `GITHUB_TOKEN` to `contents: read`, disables persisted checkout credentials, and has a 30-minute timeout. A malicious PR may still consume runner time; use an ephemeral hosted runner and do not add privileged secrets to these jobs while the advisory remains unresolved.

## CI workflow validation and safety

Changes in `.github/workflows/ci.yml`:

- Keeps `push` and `pull_request` triggers limited to `staging`, `ubuntu-24.04`, pnpm `10.5.2`, frozen lockfile install, shared build, Prisma generation/target check, API/web builds, typechecks, and serial API unit tests.
- Changes Node from `20.19.5` to `24.22.0`. Node 20 reached EOL on 2026-03-24; the current [Node release table](https://nodejs.org/en/about/previous-releases) lists Node 24 as LTS. The root manifest permits Node `>=20`; actual Render Node configuration remains unknown and should be aligned with a supported LTS.
- Sets `defaults.run.shell: bash`. GitHub's explicit Bash shell invocation enables `-e -o pipefail`, so failures from commands piped through `tee` propagate to the step instead of yielding the successful exit code of `tee`.
- Sets `actions/checkout` `persist-credentials: false`; retains `permissions: contents: read`.
- Adds API and web lint steps; current warnings do not fail either script.
- Continues to use only a dummy localhost `DATABASE_URL`. There is no service container, migration, production credential, payment/email provider secret, or database operation in this workflow.
- Failure logs upload only after a failing step and are retained seven days. The workflow has no dependency cache, so repeated hosted runs may take longer; this is an efficiency issue, not a false-green issue.

Checks:

| Command/check                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                               |            Exit | Result                                                                                                                                                   |
| --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------: | -------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `python -c "import yaml; from pathlib import Path; d=yaml.safe_load(Path('.github/workflows/ci.yml').read_text()); t=d.get('on',d.get(True)); assert set(t)=={'push','pull_request'}; assert t['push']['branches']==['staging']; assert t['pull_request']['branches']==['staging']; assert d['defaults']['run']['shell']=='bash'; assert d['permissions']=={'contents':'read'}; assert d['jobs']['linux-build-test']['env']['DATABASE_URL'].startswith('postgresql://hrm_ci:hrm_ci@127.0.0.1:5432/'); assert all(s.get('with',{}).get('persist-credentials') is False for s in d['jobs']['linux-build-test']['steps'] if s.get('uses','').startswith('actions/checkout@')); print('YAML_PARSE_AND_POLICY_ASSERTIONS=PASS')` |               0 | Parsed and asserted current workflow policy.                                                                                                             |
| `pnpm exec prettier --check .github/workflows/ci.yml`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                       |               0 | Workflow formatting passes.                                                                                                                              |
| `corepack pnpm --version` (approved host execution)                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                         |               0 | Corepack resolved pnpm 10.5.2 under Node 24.22.0. The sandbox attempt exited 1 on `EPERM` creating a Corepack temporary directory outside the workspace. |
| `Get-Command actionlint -ErrorAction SilentlyContinue`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                      | 1 / unavailable | `actionlint` is not installed; no actionlint semantic check was possible.                                                                                |
| GitHub-hosted workflow execution                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                            |         Not run | The workflow is uncommitted in a dirty worktree. No push, commit, or workflow trigger was performed.                                                     |

`node --version` exited 0 and printed `v24.22.0`; `pnpm --version` exited 0 and printed `10.5.2`.

Static review indicates CI can run on an isolated GitHub-hosted runner without production data or privileged secrets. This is not equivalent to a successful GitHub run. Linux behavior with the new Node 24 pin, action execution, dependency installation, and artifact upload still requires a reviewed PR run.

## Formatting and Git checks

- `pnpm exec prettier --check .github/workflows/ci.yml` — exit 0.
- `pnpm exec prettier --write audit-report/WORKSTREAM_A_BUILD_CI.md` — exit 0; formatted this new report only. A subsequent check of this report passes.
- `pnpm exec prettier --check .github/workflows/ci.yml apps/api/src/platform/platform.service.ts apps/web/src/components/navigation/HrNav.tsx apps/web/src/components/navigation/OrganizationNav.tsx apps/web/src/components/navigation/PlatformNav.tsx` — exit 1. Prettier flags the existing broader formatting of `platform.service.ts` and the three legacy navigation files. I did not reformat entire files because that would create unrelated diffs. The small edits follow their surrounding style.
- `pnpm exec prettier --check audit-report/WORKSTREAM_A_BUILD_CI.md` — exit 0 after formatting.
- `git diff --check` — exit 0; Git printed line-ending normalization notices for pre-existing modified files, with no whitespace errors.
- No repository-wide formatter was run. No files were staged.

## Remaining blockers and next actions

1. Run both audits from a network-enabled environment; record fresh full and production-only results. Track `picomatch` until a reviewed patched release is available; do not force an unpatched version.
2. Have an owner review and stage the existing dirty worktree deliberately. After the CI/workflow diff is approved and pushed as a PR, inspect the hosted run; this session did not trigger it.
3. Confirm the Render runtime uses a supported Node LTS and matches the Prisma/OpenSSL target. The local Windows build does not establish Linux deployment runtime compatibility.
4. Address hook dependency warnings in their owning task with UI tests, and schedule migration from deprecated `next lint` before upgrading Next to a version that removes it.
5. Use Process Explorer/Resource Monitor handle search if Prisma DLL `EPERM`/`EBUSY` recurs; identify the exact holder before acting. Current API build passed without process termination or file deletion.

No database, migration, production endpoint, commit, push, deploy, or workflow trigger was used. Browser/E2E behavior and the GitHub-hosted workflow remain unverified.
