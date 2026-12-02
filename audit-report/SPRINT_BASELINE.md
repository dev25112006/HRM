# Release Sprint Repository Baseline

Recorded: 2026-11-18  
Scope: read-only comparison of the two candidate MYR HRM repositories, followed by creation of this baseline in the authoritative checkout.

## Authoritative repository

**Use this exact path for the release sprint:**

`C:\Users\akash\OneDrive\Desktop\HRM software`

This checkout is authoritative because it contains the current production audit package and the latest audit security changes, and its branch includes the newer commit. Do not switch sprint work to the other candidate or copy files between them.

## Git evidence

| Evidence | `C:\Projects\HRM-software` | `C:\Users\akash\OneDrive\Desktop\HRM software` |
|---|---|---|
| `git rev-parse --show-toplevel` | `C:/Projects/HRM-software` | `C:/Users/akash/OneDrive/Desktop/HRM software` |
| `git branch --show-current` | `staging` | `staging` |
| `git rev-parse HEAD` | `e4a65a214c513f798ef8e88fd7beb818a2b9a1e1` | `3e34316b6dd991e02eee89b8e03b6366457e7041` |
| Recent history | `e4a65a2 (HEAD -> staging, origin/main, origin/HEAD, main) first commit` | `3e34316 (HEAD -> staging, origin/staging) feat: expand HRM platform modules and workflows`; parent `e4a65a2` |
| `git status --short` | Dirty: 164 status entries, including 110 untracked entries; many API, web, Prisma, config, debug and backup files | Dirty: 49 status entries, including 14 untracked entries; audit reports, newer fixes and prior project work |

Both repositories have substantial uncommitted work. Preserve all changes in both. This baseline did not stage, clean, reset, checkout, merge, delete, or overwrite anything.

## Audit and security artifact comparison

All nine production-audit deliverables exist under `audit-report/` in the Desktop checkout:

- `PRODUCTION_READINESS_AUDIT.md`
- `FEATURE_VERIFICATION_MATRIX.md`
- `API_ENDPOINT_INVENTORY.md`
- `SECURITY_AUDIT.md`
- `DATABASE_AUDIT.md`
- `LOG_ERROR_REPORT.md`
- `PERFORMANCE_REPORT.md`
- `DEPLOYMENT_READINESS.md`
- `REMAINING_WORK.md`

None of those nine files exists in the `C:\Projects\HRM-software` candidate.

The Desktop checkout’s `apps/api/src/common/origin.guard.ts` rejects state-changing requests carrying `access_token` or `refresh_token` cookies when both Origin and Referer are absent. Its spec includes the cookie-authenticated rejection case. Its `apps/api/src/main.ts` also disables `x-powered-by` and sets baseline response headers including CSP and production HSTS. The `C:\Projects\HRM-software` version of OriginGuard still allows state-changing requests with no Origin/Referer, its spec explicitly expects that behavior, and its `main.ts` has none of those security-header settings.

Therefore the Desktop checkout contains the nine latest reports and security changes described by the latest audit; the C: Projects checkout does not.

## Local tool availability

Read-only version checks succeeded:

- Node.js: `v24.22.0`
- pnpm: `10.5.2`
- Docker CLI: `29.4.3`
- Docker Compose: `v5.1.3`

These checks establish CLI availability only; they do not verify Docker daemon health.

## Existing processes and ports

- TCP port 3000 is listening on `0.0.0.0` and `[::]`, owned by Node PID `44876` (process start recorded as 2026-11-17 13:53:46).
- TCP port 4000 is listening on `0.0.0.0`, owned by Node PID `2192` (process start recorded as 2026-11-18 18:55:16).
- These are the project’s conventional web and API ports. The process names and ports were inspected without printing command lines or environment values. A process metadata query for its working directory was denied, so the owning checkout is **not confirmed**.
- No process was stopped or restarted.

## Execution boundary

This task only established the authoritative repository and recorded the baseline. No remediation, build/test run, database operation, migration, commit, push, or deployment was performed. **Stop here until the user confirms the path.**
