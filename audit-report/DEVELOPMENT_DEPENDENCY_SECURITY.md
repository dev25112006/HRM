# Part 7 — Development Dependency Security Review

Date: 2026-11-18  
Branch: `staging`  
Result: **PARTIAL**

## Outcome

The complete pre-update audit had five affected package/version findings: three high findings for `picomatch` versions `2.3.2`, `4.0.4`, and `4.0.7`, plus moderate findings for `glob@13.0.6` and `minimatch@10.2.6`. The two moderate findings are fixed using narrowly scoped pnpm overrides. The registry reports no patched `picomatch` version (`patched_versions: <0.0.0`; current published version is `4.0.7`), so three high findings remain. No advisory was hidden or suppressed.

The current complete audit reports three high findings (the same `picomatch` advisory across three affected installed versions); the production-only audit reports no known vulnerabilities. Since no safe patched `picomatch` release is available, the overall result is **PARTIAL**.

## Complete audit evidence

- Full machine-readable output: [PNPM_AUDIT_DEVELOPMENT_FULL.json](PNPM_AUDIT_DEVELOPMENT_FULL.json) (1,086,138 bytes; valid JSON; includes the full path list).
- Full human-readable output: [PNPM_AUDIT_DEVELOPMENT_FULL.txt](PNPM_AUDIT_DEVELOPMENT_FULL.txt). pnpm abbreviates the 2,528 `picomatch` dependency paths in this text output; the companion JSON retains the complete path array.
- Current `pnpm audit`: **exit 1**, `3 vulnerabilities found`, `Severity: 3 high`; one advisory record, GHSA-fc5q-39xc-vjpf, with affected versions `4.0.4`, `2.3.2`, and `4.0.7`.
- Current `pnpm audit --prod`: **exit 0**, `No known vulnerabilities found`.
- The previous full audit response showed two moderate advisory records and a high `picomatch` record. In the registry's audit metadata, the high count was three because three installed vulnerable `picomatch` versions are affected by that same GHSA. It was not two additional high advisory IDs.

## Findings and remediation

| Finding | Before: version and dependency path | Advisory / impact | Fix and current state |
|---|---|---|---|
| `glob@13.0.6` — moderate | API dev dependency path `apps/api > @nestjs/cli@11.0.24 > glob@13.0.6` | [GHSA-3g3m-2fjr-6pw4](https://github.com/advisories/GHSA-3g3m-2fjr-6pw4): aborting an async traversal can leave filesystem/CPU work running after rejection. Patched `>=14.0.2`. | Added scoped override `@nestjs/cli>glob: 14.0.2`; lockfile now resolves `glob@14.0.2` under Nest CLI. No current audit finding. |
| `minimatch@10.2.6` — moderate | API tooling via `@nestjs/cli > glob > minimatch`, and via `@typescript-eslint` parser/type-utils/utils > `@typescript-eslint/typescript-estree > minimatch`; corresponding web tooling through `eslint-config-next`. Audit listed 15 paths. | [GHSA-g3hv-75wg-m249](https://github.com/advisories/GHSA-g3hv-75wg-m249): crafted patterns can amplify glob parts and trigger excessive CPU/memory use. Patched `>=11.0.1`. | Added scoped override `@typescript-eslint/typescript-estree>minimatch: 11.0.1`; Nest CLI obtains `minimatch@11.0.1` through patched `glob@14.0.2`. Lockfile resolution is scoped; no current audit finding. |
| `picomatch@4.0.4` — high | API tooling through `@nestjs/cli > @angular-devkit/core/schematics > picomatch`; also `@nestjs/schematics > @angular-devkit/core`. | [GHSA-fc5q-39xc-vjpf](https://github.com/advisories/GHSA-fc5q-39xc-vjpf): single-branch repeated extglob patterns can cause regular-expression denial of service (CVE-2026-112366; CVSS 7.5). Vulnerable `<=4.0.7`; registry reports no patched version. | No safe update available. Remains. |
| `picomatch@2.3.2` — high | API dev paths through Jest (`@types/jest` / `jest` / `ts-jest` > `micromatch` or `jest-util` > `picomatch`); web dev paths through Tailwind CSS (`chokidar`, `fast-glob`, `micromatch`). | Same GHSA and impact. | No safe update available. Remains. |
| `picomatch@4.0.7` — high | API and web dev paths through `@typescript-eslint` > `typescript-estree > tinyglobby > picomatch`; web also through `tailwindcss > sucrase > tinyglobby > picomatch`. | Same GHSA and impact. | No safe update available. Remains. |

The current audit enumerates 2,528 dependency paths for the remaining `picomatch` finding. `pnpm why picomatch` confirms its paths belong to workspace `devDependencies` (Nest CLI/schematics, Jest, TypeScript ESLint, Next ESLint config, and Tailwind CSS). There are no direct `picomatch`, `glob`, or `minimatch` imports in the application sources searched under `apps` and `packages`. The current `pnpm audit --prod` result corroborates that these findings are not in the production dependency graph.

## Exploitability and environment exposure

The vulnerable code is not currently a production API runtime dependency. It is loaded when local developers, CI, or build/test jobs execute framework, lint, test, or CSS build tooling. The `picomatch` advisory requires attacker-controlled repeated-extglob input to trigger the expensive regular expression. No direct application-source invocation accepting attacker-controlled glob patterns was found. Risk remains if an untrusted contribution can cause CI/build tooling to process attacker-controlled glob patterns or project configuration. Restrict privileged CI secrets and deployment credentials from untrusted pull-request jobs until a patched release is available. This is a mitigation, not a fix or a clean all-dependency audit.

## Compatibility and breaking-change review

- `glob` 13→14 and `minimatch` 10→11 are major-version moves because the advisory patches are in those majors. Their overrides are scoped to the affected Nest CLI and TypeScript ESTree edges; unrelated Jest `glob@7`/`minimatch@3` dependencies are not globally forced to new majors. Published engine requirements permit Node 20 used by this repository. They are tooling-only, but matching major ranges can still change pattern behavior; the tests, lint, typechecks and web build below passed after installing the final scoped lockfile.
- `picomatch` was **not** forced to a nonexistent future version, patched from an unverified commit, muted, or otherwise bypassed. Registry `pnpm view picomatch version` returned `4.0.7`, and the advisory listed no patched range.

## Commands and results

Commands were run from the repository root. Exit codes are recorded as returned by the shell.

| Command | Exit | Result |
|---|---:|---|
| `pnpm audit --json` (after remediation; stdout captured to `audit-report/PNPM_AUDIT_DEVELOPMENT_FULL.json`) | 1 | Three high affected-version findings remain for picomatch; output file is complete, 1,086,138 bytes. |
| `pnpm audit` (after remediation; full output captured to `audit-report/PNPM_AUDIT_DEVELOPMENT_FULL.txt`) | 1 | Three high findings; text output says 2,528 paths and pnpm abbreviates them. |
| `pnpm audit --prod` | 0 | No known vulnerabilities found. |
| `pnpm install --lockfile-only --no-frozen-lockfile` | 0 | Updated lockfile using pnpm for scoped overrides. |
| `pnpm install --no-frozen-lockfile --ignore-scripts` | 0 | Materialized final scoped lockfile. An earlier attempt was interrupted while recreating `node_modules` (exit 1); the escalated retry completed successfully. No tracked files were discarded. |
| `pnpm --filter @hrm/api exec prisma generate --no-engine` | 0 | Generated Prisma Client for unit tests without replacing the locked Windows query-engine DLL. |
| `pnpm --filter @hrm/api test --runInBand` | 0 | 38 suites / 346 tests passed against final scoped dependencies. The first run after `--ignore-scripts` failed (exit 1; 28 suites could not load the absent generated Prisma client); after engine-less client generation, the full rerun passed. |
| `pnpm --filter @hrm/api lint` | 0 | 262 existing warnings, no errors. |
| `pnpm --filter @hrm/web lint` | 0 | Existing lint warnings; Next reports `next lint` is deprecated. |
| `pnpm --filter @hrm/api typecheck` | 0 | Passed. |
| `pnpm --filter @hrm/web typecheck` | 0 | Passed. |
| `pnpm --filter @hrm/shared build` | 0 | Passed. |
| `$env:HRM_NEXT_DIST_DIR='.next-part7-security'; pnpm --filter @hrm/web build` (PowerShell assignment followed by command; outside sandbox after worker spawn restriction) | 0 | Production build compiled and generated all 61 static pages/routes. The sandbox attempt returned `EPERM` (exit 1). Next-generated tracked `apps/web/tsconfig.json` and `apps/web/next-env.d.ts` edits were restored. |
| `pnpm --filter @hrm/api build` | 1 | Prisma engine generation failed renaming `query_engine-windows.dll.node.tmp` to `.dll.node` with `EPERM`; Nest production compilation did not run. |
| `pnpm --filter @hrm/api prisma:generate` | 1 | Same Windows DLL rename `EPERM`; ordinary engine generation remains blocked. |
| `pnpm --filter @hrm/api why picomatch --depth 3` | 0 | Confirmed API paths are workspace dev dependencies. |
| `pnpm --filter @hrm/web why picomatch --depth 3` | 0 | Confirmed web paths are workspace dev dependencies. |
| `rg -n "picomatch|fast-glob|from.*glob|from.*minimatch|glob\(" apps packages -g '!**/node_modules/**' -g '!**/*.map'` | 1 | No application source imports/usages found; rg uses exit 1 for no matches. |

The audit registry was accessed for the fresh results. No real data, production database, payment, deployment, or tracked application behavior was changed. No staging, commit, or push occurred.

## Remaining action

Monitor the upstream `picomatch` advisory for a patched release. Once available, update only the affected dependency paths with pnpm, rerun full and production audits plus the API tests, lint, typechecks and builds, then record the final clean audit. Until then, keep untrusted pull-request jobs isolated from CI secrets and do not report a clean all-dependency audit.
