# Part 9 — Repeatable GitHub Actions CI

Date: 2026-11-18  
Branch: `staging`  
Result: **PARTIAL**

## Summary

Created a Linux GitHub Actions workflow for pushes and pull requests targeting `staging`. It pins Node to `20.19.5`, matching the Linux verification in Part 8, and uses pnpm `10.5.2` from the root `packageManager` field. It installs with the frozen lockfile, builds the shared package and both apps, generates Prisma Client, checks its Linux engine target, runs API/web typechecks and runs all API unit tests. Build and test logs are uploaded for seven days only when the job fails.

The workflow was not triggered. Local Docker verification against a sanitized source snapshot passed all commands on Debian 12 with OpenSSL 3.0.22. Actual GitHub-hosted execution and the actual Render service/runtime configuration remain unverified.

## Existing configuration and versions

- Checked for `.github` workflows before creating anything. `.github` did not exist; no workflow configuration was present.
- The root manifest pins pnpm exactly as `pnpm@10.5.2` in `packageManager`.
- The root `engines` field says Node `>=20.0.0`, but no exact Node pin exists in a `.node-version`, `.nvmrc`, or `.tool-versions` file. The workflow therefore pins Node `20.19.5`, the exact version already verified in Part 8 and compatible with the existing Node engine range. This is a workflow-level pin, not a new repository-wide Node version declaration.
- The existing API build script is `node scripts/prisma.cjs generate && nest build`; Prisma generation script is `node scripts/prisma.cjs generate`. The workflow uses these existing commands and makes no application/dependency changes.
- The Prisma schema uses `provider = "prisma-client-js"`; its generator has no explicit `binaryTargets`, so the Prisma default is `native`.

## Workflow design and changes

Created [.github/workflows/ci.yml](../.github/workflows/ci.yml). It:

- runs on `push` and `pull_request` events targeting `staging`;
- uses `ubuntu-24.04`, Node `20.19.5`, and pnpm `10.5.2`;
- grants only `contents: read`, uses no repository secrets, and has no database service;
- uses a dummy localhost `DATABASE_URL` only to satisfy Prisma schema loading; it does not connect to a database or run migrations;
- installs OpenSSL before dependency installation and generation, then fails if Prisma does not compute `debian-openssl-3.0.x`;
- runs `pnpm install --frozen-lockfile`, shared build and artifact checks, Prisma generation, API and web production builds, API and web typechecks, and the full serial API unit test suite;
- tees command output into `ci-logs/` and uploads the logs only when a job fails. No credentials are added to artifacts.

No root package manifest, lockfile, workspace manifest, API source, or Prisma schema was changed in Part 9. Existing uncommitted user changes were preserved. No workflow run, commit, push, or deployment was initiated.

## Prisma/OpenSSL and Render assessment

### Engine evidence

The Part 8 Linux run used a Debian Bookworm slim image without an OpenSSL executable. Prisma warned that it could not detect OpenSSL and fell back to `openssl-1.1.x`. That proved the build command could complete but did not establish the preferred engine target for a Bookworm runtime.

I repeated the clean Linux build with OpenSSL installed before pnpm installation and Prisma generation. The verification used `node:20.19.5-bookworm-slim`, then installed the Debian OpenSSL package. It reported `OpenSSL 3.0.22`; Prisma 6.19.3 reported `Computed binaryTarget : debian-openssl-3.0.x`, and the generated file was `libquery_engine-debian-openssl-3.0.x.so.node`. The API build, API/web typechecks, and all API unit tests passed in that run.

Prisma v6 documentation maps Debian 12 (Bookworm) to `debian-openssl-3.0.x` and lists OpenSSL 3.x, zlib, libgcc, and glibc as Linux runtime dependencies. The schema's default `native` target means the generation environment must have OpenSSL detectable before generation. References: [Prisma v6 binary target table](https://www.prisma.io/docs/orm/v6/reference/prisma-schema-reference) and [Prisma v6 system requirements](https://www.prisma.io/docs/orm/v6/reference/system-requirements).

### Render runtime boundary

The deployment guide describes Render as the API host, but there is no `render.yaml`, Dockerfile, or provider-dashboard evidence identifying the actual service runtime. Render documents its native Node.js runtime as Debian 12 Bookworm; it also supports custom Docker runtimes. For the documented **native Debian 12 x86_64** case, the tested `debian-openssl-3.0.x` target matches Prisma's Bookworm target mapping. Render's public runtime documentation does not prove the libraries in this specific service instance, and a custom Docker runtime could use a different base image. Therefore the generated engine/runtime compatibility for the actual deployed Render service is **NOT VERIFIED**. Reference: [Render native runtimes](https://render.com/docs/native-runtimes) and [Render runtime selection](https://render.com/docs/language-support).

The workflow verifies target selection on its runner and builds there; it cannot establish the Render image's runtime libraries. Before release, inspect the Render service's runtime/base image and confirm `libssl.so.3`, `libz.so.1`, `libgcc_s.so.1`, glibc, architecture, and the selected Prisma engine in that actual image. No Render process or production database was accessed.

## Commands and exit codes

The successful local run was executed with a disposable Docker container and temporary source snapshot. The snapshot excluded `.git`, all environment files, logs, `node_modules`, build outputs, and generated caches. It used no production data or secrets. Full stdout/stderr and exit codes are preserved in [SPRINT_PART_9_CI_OUTPUTS/debian12-openssl3](SPRINT_PART_9_CI_OUTPUTS/debian12-openssl3); `summary.tsv` and per-command `*.log` files are the authoritative output record.

| Command/check | Exit | Result |
|---|---:|---|
| Existing-workflow check (`Test-Path .github`; prior `rg --files --hidden .github`) | 0 / 1 | `.github` did not exist; no existing workflows to preserve or extend. |
| Docker Linux sequence (`docker run --rm -v "${snapshot}:/src:ro" -v "${outDir}:/out" node:20.19.5-bookworm-slim sh /src/run-part8.sh`) | 0 | PowerShell variables resolved to the disposable snapshot/output directories under `%TEMP%`; all steps completed. |
| `apt-get update` and `apt-get install -y openssl` in container | 0 / 0 | OpenSSL installed before pnpm install and Prisma generation. |
| `openssl version` | 0 | `OpenSSL 3.0.22 25 Aug 2026`. |
| `node --version`; `pnpm --version` | 0 / 0 | `v20.19.5`; `10.5.2`. |
| `pnpm install --frozen-lockfile` | 0 | Frozen workspace install passed. |
| `pnpm --filter @hrm/shared build` plus non-empty `dist/index.js` and `dist/index.d.ts` checks | 0 / 0 | Build and output checks passed. |
| `pnpm --filter @hrm/api prisma:generate` | 0 | Generated Prisma Client 6.19.3. |
| `pnpm --filter @hrm/api exec prisma -v` | 0 | Computed target: `debian-openssl-3.0.x`. |
| Generated engine file check | 0 | `libquery_engine-debian-openssl-3.0.x.so.node` exists. |
| `pnpm --filter @hrm/api build` | 0 | Prisma generation and Nest production build passed. |
| `pnpm --filter @hrm/web build` | 0 | Next production build passed; all 61 static pages/routes generated. |
| `pnpm --filter @hrm/api typecheck` | 0 | Passed. |
| `pnpm --filter @hrm/web typecheck` | 0 | Passed. |
| `pnpm --filter @hrm/api test --runInBand` | 0 | 38 suites / 346 tests passed. |
| `python -c "import yaml; from pathlib import Path; d=yaml.safe_load(Path('.github/workflows/ci.yml').read_text()); t=d.get('on', d.get(True)); assert set(t) == {'push','pull_request'}; assert 'linux-build-test' in d['jobs']; print('YAML_PARSE=PASS')"` | 0 | Parsed triggers and job structure. |
| `pnpm exec prettier --check .github/workflows/ci.yml` | 0 | Workflow formatting and YAML syntax passed. |
| `actionlint` availability | N/A | Not installed; no GitHub-hosted workflow run was performed. |

## Remaining verification gaps

1. Run this workflow on GitHub after the owner reviews and pushes the existing candidate changes to `staging`; this session did not trigger it.
2. Verify that GitHub Actions' `ubuntu-24.04` runner reports the expected `debian-openssl-3.0.x` string and passes the full workflow. Local Docker verification is strong build evidence but is not GitHub-hosted execution.
3. Confirm the actual Render service is using the native Debian 12 Node runtime or inspect its custom Docker image. Check its OpenSSL and shared-library inventory, run `prisma -v` there without printing environment values, and perform a non-production health/query smoke test only after a safe staging database is explicitly identified.
4. The repository still lacks a repository-wide exact Node pin; CI pins `20.19.5`, while the manifest permits any Node version `>=20`. Align Render's configured Node version with the chosen CI version or deliberately test both versions.

**Final result: PARTIAL** — the repeatable workflow is present and its commands passed on a matching local Linux/OpenSSL 3 environment, but the workflow was not triggered and the actual Render runtime remains unverified.
