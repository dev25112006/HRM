# HRM Codebase Optimization Audit

Date: 2026-11-18
Scope: read-only Phase 1 audit of the current workspace before optimization changes.

## Workspace and execution history

- Branch `staging`, HEAD `3e34316` (`feat: expand HRM platform modules and workflows`).
- Existing plan-entitlement changes, tests and the leave execution report were present before this audit. They are user work and were not altered.
- Existing `PRODUCTION_AUDIT_PROGRESS.md` records successful API and web typechecks, API build, API Jest (34 suites / 297 tests), Prisma schema validation, and web production build in the prior audit. It also records dependency advisories, lack of end-to-end tenant/browser tests, and that production-like migration/payment/email verification remains pending. Those results are historical, not rerun as part of this audit.
- Previous database investigation notes indicate the local `hrm_dev` schema was up to date after applying the existing manual provisioning migration; no DB command or write was run for this audit.

## Architecture inspected

- pnpm workspace with `apps/api` (NestJS 11, TypeScript, Prisma 6/PostgreSQL), `apps/web` (Next.js 15 App Router, React 19, TypeScript), and `packages/shared`.
- API startup validates environment, configures credentialed CORS, and installs a global whitelist/forbid/transform validation pipe. `AppModule` registers authentication, tenant, and permission guards globally. Prisma client connection is established on module init with bounded retry.
- Auth uses JWT and HTTP-only cookies (`SameSite=Lax` in current auth controller); login throttling is process-local. API calls in the web app are centralized through `apiFetch` for most domain clients, with explicit fetch use for some auth/health operations.
- The Prisma schema includes organization-scoped employee, document, vendor, leave, payroll, recruitment and subscription models. The documents tables have tenant/employee composite indexes and uniqueness constraints. Existing implementation has paginated document and vendor lists and indexes for common tenant lookups.

## Prioritized findings

### P1 — Documents employee listing fans out database reads

`apps/api/src/documents/documents.service.ts`, `listEmployees`, `profile`, `typesFor`, `currentVersions`.

The list first fetches a page of employees, then calls `profile()` for each employee. `profile()` issues two concurrent SQL queries, one for applicable types/requirements and one for current document versions. A full 20-employee page therefore performs 40 profile reads in addition to count and page reads (42 total before membership/default-type setup). This is a real, input-bounded but avoidable query fan-out. The page maximum is 100, making the number of round trips scale linearly with page size. The existing document lookup indexes are appropriate; batching page reads should reduce round trips without a schema migration. Sensitive-type filtering and organization predicates must remain in place.

### P2 — Legacy wide queries and full-row includes need continued review

Some administrative/reporting service paths use wide `include` / `findMany` selections, including subscription/payment/audit and employee profile paths. A targeted query-by-query review with production-like data and Prisma query logging is needed before safe projection changes; blindly narrowing results may break existing consumers. Existing report notes document this as an area for measured follow-up, not a verified fix target in this pass.

### P2 — Tenant isolation has unit coverage but lacks full two-tenant end-to-end evidence

The documents service explicitly scopes employee lookups and documents by organization and has unit tests for unauthorized membership and cross-tenant employee lookup. The prior readiness report records no isolated two-organization E2E environment. This is a verification gap, not evidence of a current tenant escape. Validate all optimized SQL with the authenticated organization ID and extend integration coverage when a safe test DB is available.

### P2 — Runtime/production measurements and external integrations remain incomplete

The prior readiness report notes no load test or browser E2E suite, no production-like data, in-memory auth throttling (not shared across API replicas), local encrypted document storage whose production durability needs verification, and pending email/payment-provider E2E checks. These require environment/provider setup; no safe production measurement could be inferred from source or historical unit results.

### P3 — Web rendering optimization cannot be prioritized from source counts alone

Source inventory found 95 `useEffect` occurrences, 85 direct `fetch`/`apiFetch` occurrences in app/component TSX, and 37 `useMemo`/`memo` occurrences. These counts are only an inventory, not proof of rerenders or duplicate requests. Without browser profiling and representative interactions, broad memoization or client/server component conversion would be speculative. Existing web build warnings are documented in the prior readiness report.

## Audit constraints and decision

- No application source, dependency manifest, environment secret, database record, or migration was modified during Phase 1.
- No cache is justified by audit evidence: current reads include permission- and tenant-sensitive data, while a safe invalidation contract has not been established.
- The first implementation target is the P1 Documents query fan-out, using page-batched reads and retaining authorization, tenant predicates, DTO shape, and per-employee completion logic. No schema/index migration is indicated by current evidence.
- Production deployment readiness remains separate from this optimization. Review `PRODUCTION_READINESS_REPORT.md` and `PRODUCTION_AUDIT_PROGRESS.md` for the open external environment and verification dependencies.

## Phase 2 implementation and verification

### Documents list batching

Changed `apps/api/src/documents/documents.service.ts` and `apps/api/src/documents/documents.service.spec.ts`.

- Added a page-batch profile loader: document types/requirements and current versions are each loaded once for the employee IDs on the page, then grouped in memory by employee.
- Shared response shaping between single-profile and list-profile paths to keep completion counts, upload availability, filename/mime/expiry fields, and response shape consistent.
- Preserved organization scope in both batch queries; employee IDs and organization ID are parameterized. The existing membership permission check and sensitive-document visibility rule remain in place.
- No schema, index, migration, cache, dependency, or database record change was needed.
- Before: two profile queries per employee (up to 40 on the default 20-person page), plus membership, total-count, and page queries, for 43 `$queryRaw` calls. After: two batch profile queries irrespective of page size, plus membership, count, and page reads, for five `$queryRaw` calls. The unit test directly observes five calls and checks tenant/employee bound values. No wall-clock or production-database latency benchmark was available, so no latency gain is claimed.

### Verification results

- API typecheck: passed (`pnpm --filter @hrm/api typecheck`).
- Web typecheck: passed (`pnpm --filter @hrm/web typecheck`).
- Focused Documents tests: passed (1 suite, 3 tests, including new batched-list tenant/sensitivity coverage).
- Full API Jest suite: passed (37 suites, 332 tests).
- Standalone Nest compile: passed (`pnpm --filter @hrm/api exec nest build`).
- Normal API package build: Prisma Client generation failed with Windows `EPERM` while renaming the query-engine DLL; the existing API process has the generated engine loaded. The standalone Nest build passed using the already-generated client. No API process was stopped.
- Web production build: passed after requesting outside-sandbox process execution approval; Next compiled, lint/type checks completed, and all 61 static pages were generated. Existing lint warnings remain (unused imports/values, missing hook dependencies, and `<img>` optimization notices).
- `git diff --check`: passed. Working-tree review confirms the prior plan/leave changes remain present and no other tracked project files were changed by the build.

## Remaining issues and next steps

1. Run `pnpm --filter @hrm/api build` once the current API process can be safely stopped/restarted, to let Prisma Client regenerate and confirm the package build end to end. The API source compile already passed independently.
2. Exercise `/documents/employees` against a safe populated PostgreSQL test organization to verify database execution/query plans and compare observed latency at representative page sizes. Do not use live customer data for load testing.
3. Add full two-tenant API/browser integration tests when an isolated test environment is available; the current tests prove the batch loader binds tenant context, not the entire live guard/database path.
4. Address remaining web lint warnings and production readiness findings (shared rate limiting, dependency advisories, storage durability, and external provider verification) as separate reviewed tasks. No speculative frontend memoization or caching was added.
