# Next Release Task Plan

Date: 2026-11-18  
Basis: `RELEASE_CANDIDATE_REVIEW.md`, `FINAL_RELEASE_CANDIDATE_REPORT.md`, `REMAINING_WORK.md`, `DEPLOYMENT_READINESS.md`, and targeted current-source checks. No application code or database was modified.

## Reconciled status

| Blocker or concern | Status now | Evidence and reconciliation |
|---|---|---|
| Windows Prisma DLL prevents API build | **Resolved for clean Linux build; Windows-specific failure remains an environment issue.** | `SPRINT_PART_8_LINUX_BUILD.md` and `SPRINT_PART_9_CI.md` record successful API production build, Prisma generation, shared build, typechecks and tests in a disposable Debian/OpenSSL 3 snapshot. The later `FINAL_RELEASE_CANDIDATE_REPORT.md` still accurately records the Windows `EPERM` failure but overstates this as a general API build blocker. Current workflow has not run on GitHub, and the review did not rebuild locally. |
| CI pipeline | **Partially resolved.** | `.github/workflows/ci.yml` exists and passed local YAML/Prettier structure checks; it has not run on GitHub. It has unit tests but no disposable PostgreSQL integration job or browser E2E. Hosted runner/action availability remains unverified. |
| Original 9 production dependency advisories | **Reported remediated, but needs fresh confirmation.** | `SECURITY_DEPENDENCY_REMEDIATION.md` records `pnpm audit --prod` exit 0. `DEVELOPMENT_DEPENDENCY_SECURITY.md` records remaining development-only `picomatch` high findings (three affected installed versions) and production audit exit 0. The later Final RC report's “9 production advisories” claim conflicts with those more specific reports and should be treated as stale or misclassified. Current review's online audit was blocked by registry `ECONNREFUSED`, so present advisory status is not established. |
| Tenant isolation | **Still unverified end to end.** | Source review found no confirmed bypass in sampled modules, but the final report says DB-backed cross-tenant tests target `hrm_dev` and were not run; no disposable isolated database was established. |
| Authentication/CSRF implementation | **Partially resolved at source/unit level; production behavior remains unverified.** | Cookie, OriginGuard, production CORS validation and security-header changes have unit/source evidence; current review reran 38 API suites successfully. Real browser, deployed HTTPS domains, cookie policy and proxy behavior were not exercised. |
| Production role/core workflows and browser E2E | **Still unverified.** | API unit tests are not role-by-role end-to-end evidence. No browser E2E run is documented. |
| New vendor permission migration | **Reviewed, not applied or validated against a database.** | SQL is additive/idempotent and schema PK supports its conflict clause; historical local `hrm_dev` status does not establish this new migration is applied or safely exercised. |
| Backup and restore / durable file storage | **Still open; highest data-loss concern.** | Reports consistently lack a verified backup artifact/restore drill and durable private file storage recovery evidence. Prior backup plan is a proposal, not a configured provider guarantee. |
| Email and PayU | **Still unverified.** | Reports document only mocked/provider adapter tests. No controlled email receipt or successful PayU sandbox transaction/callback is evidenced. Do not describe PayU as verified. |
| Deployment configuration/runtime | **Still unverified.** | No Vercel/Render manifest or provider-console evidence. CI Linux target matches the tested Debian/OpenSSL 3 image, but the actual Render image, PostgreSQL SSL/pooling, CORS/cookie domains, health checks and rollback settings are unknown. |
| Performance risk | **One current source issue; measurements absent.** | `apps/api/src/platform/platform.service.ts:108-113` returns every organization with membership/employee counts and no `take`, pagination or caller limit. The source finding is confirmed; latency/load impact has not been measured. |
| Historical log credential-pattern findings | **Unresolved historical evidence, not a confirmed secret leak.** | Final RC report says short `token`/`password` assignment matches in an old `api-live.log` were withheld and may be placeholders; their meaning was not established. Have an owner review a sanitized copy. Do not treat the old match count as a current runtime incident. |
| Lint warnings and empty web test script | **Known debt, not the highest release blocker.** | Review reran lints with exit 0 (262 API warnings; web warnings and `next lint` deprecation). API tests passed 38 suites/346 tests. The web package's `test` script remains a placeholder; browser workflows are still untested. |

## Unresolved blockers ranked

Risk is relative: **Critical / High / Medium / Low**. Effort: **Low / Medium / High / Very high**. Production impact refers to release safety and service reliability, not certainty of an incident.

| Rank | Unresolved task | Security risk | Data-loss risk | Production deployment impact | Effort | Why / needs |
|---:|---|---|---|---|---|---|
| 1 | Prove tenant isolation with two organizations and role permissions across critical APIs | **Critical** | Low | **Critical** | High | Cross-tenant exposure is a SaaS release gate. Requires a disposable PostgreSQL database and test identities; never use `hrm_dev` unless separately proven disposable. |
| 2 | Establish and test encrypted DB/file backup and restore | Medium | **Critical** | **Critical** | High | There is no demonstrated recoverable state or coordinated file/DB restore. Requires provider backup configuration/console access and a new empty disposable restore target. |
| 3 | Verify and configure actual deployment topology: Render runtime, PostgreSQL SSL/pool, Vercel/Render origins, cookies, readiness/health and rollback | High | High | **Critical** | High | Source/docs are not proof of actual production settings. Requires provider access; browser checks need an isolated staging deployment/domain. |
| 4 | Complete auth/role/core workflow browser E2E and negative authorization tests | High | Low | High | High | Current API unit suite is good but cannot prove real redirects, sessions, tenant boundaries, loading/network behavior or unauthorized UI/API journeys. Requires isolated database and browser; staging credentials/test accounts may be needed. |
| 5 | Verify email invitation/reset delivery and PayU sandbox transaction/callback/duplicate handling | Medium | Medium | High | Medium–High | Requires controlled recipient/provider account and PayU merchant sandbox credentials, callback URL reachability and test order. Never use live PayU mode. |
| 6 | Rerun `pnpm audit` and `pnpm audit --prod`; resolve/accept the recorded development advisory | High (CI/build tooling) | Low | Medium–High | Low to investigate; update effort unknown | Current audit was blocked by registry connectivity. Prior precise report shows a dev-only `picomatch` GHSA across three versions, no patch reported at that time; updates should wait for current registry evidence and compatible remediation. |
| 7 | Bound and paginate the platform organizations endpoint | Low–Medium availability/security | Low | Medium–High | Medium | Current endpoint eagerly fetches every organization and counts relations. This is directly fixable and testable in the repository without secrets, provider accounts or a DB. |
| 8 | Run the new GitHub Actions workflow and close any hosted-runner issues | Low | Low | High (release confidence) | Low | Needs GitHub Actions execution on the staging branch/PR. This is external CI access; workflow itself is already present and locally parse-checked. |
| 9 | Review historical log matches with an owner and rotate only if a real credential is confirmed | Potentially High | Low | Medium–High | Low–Medium | Existing report intentionally withheld values. Requires a sanitized owner review and, conditionally, provider credential rotation. |
| 10 | Measure queries/load and verify pagination/indexes beyond the known organizations listing | Low–Medium availability | Low | Medium | Medium–High | No current query plans, slow-query telemetry or measured safe load run exists. Start with the bounded endpoint, then use isolated representative data. |

## Highest-priority task that can be completed locally

### Implement bounded, compatible pagination for Platform Admin organization listing

This is the best next local implementation task because it closes a confirmed unbounded-query risk without depending on credentials, provider consoles or a database, and it can be verified with the existing unit-test style. It is a performance/availability safeguard, not a substitute for the tenant isolation release gate.

**Current source evidence:** `apps/api/src/platform/platform.service.ts:108-113` runs `organization.findMany` with relation counts but no `take`, `skip`, or cursor. `apps/api/src/platform/platform.controller.ts:60-63` exposes it without query pagination. `apps/web/src/app/platform/organizations/page.tsx` currently fetches an array and performs search/status filtering client-side, so changing the response shape without updating that page would break it.

**Suggested scope:**

1. Add validated `page` and `limit` query parameters, with a small default and a hard maximum (for example, 100); reject or safely normalize invalid/negative/oversized values.
2. Query a stable sort (`createdAt` plus unique `id`) with `skip`/`take` and a total count; retain platform permission enforcement.
3. Update the platform organizations API client and page to consume paged results and show navigation while preserving search/status behavior or explicitly making those filters server-side.
4. Add service/controller tests for default page, maximum cap, invalid input, stable pagination, total count, and forbidden access. Add a frontend test only if an established test harness is available; do not treat component rendering as API correctness.

**Likely files:**

- `apps/api/src/platform/platform.controller.ts`
- `apps/api/src/platform/platform.service.ts`
- `apps/api/src/platform/platform.service.spec.ts`
- `apps/web/src/lib/platform.ts`
- `apps/web/src/app/platform/organizations/page.tsx`
- A query DTO file under `apps/api/src/platform/dto/` if consistent with existing validation patterns.

**Risks:** the current endpoint returns an array, so introducing an envelope is a compatibility change for any additional consumers. Search all callers first; either update them atomically or preserve the array contract and add a versioned/parallel paged endpoint. Offset pagination can drift during concurrent inserts; use stable ordering and document the behavior, or use cursor pagination if matching existing project conventions. Ensure platform-only authorization is unchanged and never accept an organization filter that bypasses platform scoping.

**Verification strategy:** run API focused service/controller tests, API typecheck/lint and full API unit suite; run web typecheck/lint and production build in isolated output. Add assertions that `take` never exceeds the cap and page ordering is deterministic. If a disposable database becomes available, verify pagination/counts there; no production/local developer DB should be used. Record results in the relevant audit report. No migration is needed for this task.

## Tasks requiring external credentials, production/provider access, or isolated infrastructure

| Task | External need |
|---|---|
| Tenant isolation and critical DB-backed role/API journeys | Disposable PostgreSQL with known-empty isolated database, seeded synthetic tenants/users; preferably CI service container. |
| Migration application and applied-state verification | Disposable PostgreSQL first; production/staging migration status only through explicitly approved provider context and after separate backup/change control. |
| Backup/restore and durable file recovery | Provider console/backup entitlement, encrypted backup destination/key custody, and a newly created empty restore database/storage target. |
| Browser authentication/cookie topology and four-role E2E | Browser runner plus isolated app/API/database and synthetic role accounts; real staging domains/proxy needed for cross-site cookie conclusions. |
| Email invitation/reset delivery | Configured non-production email provider/relay credentials and a controlled test recipient. Never use employee addresses. |
| PayU | Sandbox merchant credentials, sandbox endpoints and reachable callback/webhook URL. No live transaction. |
| Deployment/runtime/SSL/health/rollback verification | Read access to Vercel, Render and PostgreSQL configuration; staging environment for runtime checks. Never print secret values. |
| GitHub workflow execution | GitHub repository/Actions access and a staging push or PR event. Keep privileged secrets unavailable to untrusted PRs. |
| Fresh dependency audit | Network access to the package registry/security audit service. Advisory remediation may need upstream patch availability. |
| Historical log secret determination | Owner review of a sanitized copy; provider access only if a real credential is confirmed and needs rotation. |

## Recommended task for the next implementation session

**Implement and test bounded, backward-compatible pagination for `GET /platform/organizations`, including updating its current Platform Admin consumer.**
