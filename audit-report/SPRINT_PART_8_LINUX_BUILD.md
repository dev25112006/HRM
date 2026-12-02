# Part 8 — Linux API Production Build Verification

Date: 2026-11-18  
Repository branch: `staging`  
Overall result: **PARTIAL**  
API Linux production build result: **PASS**

## Conclusion

The API production build genuinely succeeds in Linux when run from a cache-free isolated snapshot. The successful run used Node `v20.19.5`, pnpm `10.5.2`, and `pnpm install --frozen-lockfile`. Shared package build and output checks, repository Prisma generation, API build, API/web typechecks, and the full API unit suite all exited 0. The Windows Prisma DLL rename failure did not occur in Linux.

This is a local Docker Linux verification, not a configured CI result. The repository has no `.github/workflows` files or other CI configuration. Also, `package.json`, `apps/api/package.json`, `apps/web/package.json`, and `pnpm-lock.yaml` are currently modified and uncommitted; the frozen install verified that current candidate snapshot, not the `HEAD` commit's lockfile. For those reasons the overall result is **PARTIAL**, even though the Linux build itself passed.

## Runner and isolation

- WSL was unavailable: `wsl --status` returned `Wsl/EnumerateDistros/Service/E_ACCESSDENIED`.
- No GitHub Actions or other CI workflow exists in the repository (`rg --files --hidden -g '.github/workflows/**' ...` returned no workflow files).
- Docker Desktop's Linux engine was available outside the sandbox: `docker info --format '{{.OSType}} {{.Architecture}}'` returned `linux x86_64` (exit 0).
- Used official image `node:20.19.5-bookworm-slim`, digest `sha256:9e70124bd00f47dd023e349cd587132ae61892acc0e47ed641416c3e18f401c3`.
- Copied current source, workspace manifests and lockfile into a temporary snapshot under `%TEMP%`; excluded `.git`, `.env*`, logs, `node_modules`, build outputs, and generated caches. No environment secrets were copied. No secrets were printed to the logs.
- The container received only a dummy localhost `DATABASE_URL` for Prisma schema generation. No database was attached or contacted; no migration command was run.
- The container was removed after execution (`docker run --rm`). The authoritative source files were not changed by the Linux checks. The requested report and output artifacts were created under `audit-report/`.

## Final clean-snapshot command results

| Command | Exit | Result |
|---|---:|---|
| `node --version` | 0 | `v20.19.5` |
| `corepack enable` | 0 | Passed |
| `corepack prepare pnpm@10.5.2 --activate` | 0 | Passed |
| `pnpm --version` | 0 | `10.5.2` |
| `pnpm install --frozen-lockfile` | 0 | Installed 858 resolved packages from the frozen lockfile; no lockfile rewrite. |
| `pnpm --filter @hrm/shared build` | 0 | Passed |
| `test -s packages/shared/dist/index.js && test -s packages/shared/dist/index.d.ts` | 0 | Both shared build artifacts exist and are non-empty. |
| `pnpm --filter @hrm/api prisma:generate` | 0 | Repository's existing script generated Prisma Client 6.19.3. |
| `pnpm --filter @hrm/api build` | 0 | Passed: Prisma generation and Nest production compilation both completed. |
| `pnpm --filter @hrm/api typecheck` | 0 | Passed |
| `pnpm --filter @hrm/web typecheck` | 0 | Passed |
| `pnpm --filter @hrm/api test --runInBand` | 0 | 38 suites, 346 tests passed. |
| `docker run ... sh /src/run-part8.sh` | 0 | All final sequence steps completed; see full runner output. |

Complete output for each command, including exit codes, is preserved in [SPRINT_PART_8_LINUX_BUILD_OUTPUTS/final-clean-snapshot](SPRINT_PART_8_LINUX_BUILD_OUTPUTS/final-clean-snapshot). `summary.tsv` gives the full exit-code summary; individual `*.log` files contain stdout/stderr and each command's appended `EXIT_CODE` line. `container-run.log` contains the overall container output.

### First diagnostic attempt

The first copied snapshot unintentionally included stale TypeScript incremental metadata. In that run, the shared build exited 0 but did not emit `packages/shared/dist`; the API build then failed to resolve `@hrm/shared` (exit 1), and API typecheck failed for the same missing package output (exit 2). This was a snapshot cleanliness issue, not a valid clean-build result. I removed all copied `.tsbuildinfo` files and prior `.next*`/`dist-dev` outputs, reran from a clean snapshot, and added an explicit shared output check. The successful results above are from that second, cache-free run.

The diagnostic attempt's complete outputs are preserved in [SPRINT_PART_8_LINUX_BUILD_OUTPUTS/initial-cache-diagnostic](SPRINT_PART_8_LINUX_BUILD_OUTPUTS/initial-cache-diagnostic).

## Warnings and limits

Prisma warned during installation and generation that it could not detect OpenSSL and defaulted to `openssl-1.1.x`. Prisma Client generation and the API production build still completed with exit 0. A production API process and live database connection were not started, so this check does not prove runtime engine/database connectivity. The CI image should install/provide a supported OpenSSL runtime and validate that runtime separately.

The tests were unit tests only. No integration database or production service was involved. The current local Git state is dirty; the tested manifests and lockfile are the present working-tree versions. No Git changes were staged, committed, pushed, or deployed.

## Minimal GitHub Actions workflow proposal — not created

No workflow was added or triggered. After the candidate changes are reviewed and committed, a minimal PR/push workflow can reproduce this sequence on a hosted Linux runner. The setup-node action supports pnpm cache configuration according to [GitHub's Node.js workflow guide](https://docs.github.com/en/actions/tutorials/build-and-test-code/nodejs?learn=continuous_integration); caching is optional and omitted here.

```yaml
name: Linux API build verification
on: [push, pull_request]
permissions:
  contents: read
jobs:
  build:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v6
      - uses: actions/setup-node@v7
        with:
          node-version: 20.19.5
      - run: corepack enable
      - run: corepack prepare pnpm@10.5.2 --activate
      - run: pnpm install --frozen-lockfile
      - run: pnpm --filter @hrm/shared build
      - run: pnpm --filter @hrm/api prisma:generate
        env:
          DATABASE_URL: postgresql://hrm_dummy:hrm_dummy@127.0.0.1:5432/hrm_dummy?schema=public
      - run: pnpm --filter @hrm/api build
        env:
          DATABASE_URL: postgresql://hrm_dummy:hrm_dummy@127.0.0.1:5432/hrm_dummy?schema=public
      - run: pnpm --filter @hrm/api typecheck
      - run: pnpm --filter @hrm/web typecheck
      - run: pnpm --filter @hrm/api test --runInBand
```

## Exact next actions

1. Review the dependency manifest and lockfile changes already present in the worktree; they remain uncommitted.
2. Once those intended changes are committed by the repository owner, run the proposed workflow against that commit to verify the committed lockfile and source together.
3. Add OpenSSL to the CI image (or use a supported image) and confirm Prisma engine selection/runtime behavior without connecting to a real database.
4. Keep the Linux build job free of production secrets and database credentials; Prisma generation only needs a dummy URL.
