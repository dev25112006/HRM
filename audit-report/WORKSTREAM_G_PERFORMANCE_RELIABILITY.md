# WORKSTREAM G — Performance, Reliability & Scalability Audit

**Audit date:** 2026-11-19  
**Repository:** `C:\Users\akash\OneDrive\Desktop\HRM software`  
**Verdict: PASS WITH FOLLOW-UP**

## Executive summary

This was a static code review plus repository-local verification. No production service or database was accessed, no migration was run, and no load test or benchmark was run. The isolated synthetic-data benchmark environment is not configured in the repository; `docker-compose.yml` defines only a local PostgreSQL service defaulting to `hrm_dev`, so it was intentionally not started or used. Therefore there are no throughput, latency, or capacity claims.

Confirmed performance defect fixed: attendance summary previously fetched every attendance row for the requested organization/date into Node.js, then scanned the rows to compute counts. It now asks PostgreSQL for status groups and the checked-in count, and computes total employees with a count query. This removes per-row transfer and application memory growth while keeping the response fields and tenant/date predicates.

Key follow-up risks are period payroll calculation's per-employee query loop and long interactive transaction; unbounded vendor CSV export; several broad dashboard aggregate requests; and process-local rate limiting/outbox polling that do not coordinate across API replicas. Existing page/list APIs generally cap page sizes at 100, but offset pagination becomes increasingly expensive at deep pages. No frontend bundle or runtime profiling data was available.

The worktree contained numerous pre-existing modified and untracked files before this audit. Those were preserved. This workstream changed `apps/api/src/attendance/attendance.service.ts`, updated its existing spec `apps/api/src/attendance/attendance.service.spec.ts`, and added this report.

## Backend performance findings

### Confirmed fix

- `apps/api/src/attendance/attendance.service.ts` — `summary()` used `findMany()` without a row limit for the selected day, held all attendance records in process memory, then used `filter` and `reduce`. Replaced with `groupBy(status)` and a filtered `count(checkInAt != null)` executed in parallel with the employee count. The result size is now bounded by the attendance status cardinality, independent of employee count. No response contract or tenant filter changed.

### Follow-up findings (static review)

- **High: payroll N+1 and long transaction.** `apps/api/src/payroll/payroll.service.ts:356-415` locks the payroll period and keeps one interactive transaction open while iterating all active employees. For each employee it separately reads salary assignments, attendance, and unpaid leave, then performs calculations. This implies roughly three data reads per employee, plus writes, inside the transaction. Runtime and lock duration grow with workforce size; concurrent period actions serialize on the period lock. Review batching the related reads and separating bounded computation from the minimum atomic persistence step, while retaining period serialization and idempotency.
- **High: vendor CSV export is unbounded.** `apps/api/src/vendors/vendors.service.ts:149-152` calls `findMany()` with no `take`, then creates a second full in-memory row/CSV representation. A large organization can cause high DB transfer, heap usage, and event-loop pause. Add bounded/streaming export semantics in a separately reviewed contract change; do not silently truncate the existing export.
- **Medium: broad report fan-out.** `apps/api/src/reports/reports.service.ts` performs multiple independent counts and `groupBy`s per dashboard section. Workforce performs around ten operations before its result, while the platform report performs twelve initial operations plus two lookup operations. `Promise.all` reduces wall time in the single request but increases simultaneous database work and pool demand. Platform growth groups by exact `createdAt` and then aggregates months in JS, so the DB groups by timestamp granularity before the month-level rollup.
- **Medium: wide platform report input.** The platform report includes up to 500 organizations for a filter control and up to 100 employee-distribution groups, while the headline organization totals/counts cover the full matching set. This is a capped payload, but the list is fixed and not user-paginated, so organizations beyond the first 500 cannot be represented by that control.
- **Medium: offset pagination cost.** Employee, attendance, leave, reports, vendor and platform audit-log lists use `skip`/`take`. Page sizes are normally validated/capped at 100; deep offsets still require PostgreSQL to walk and discard earlier matches. Tenant/date/order indexes help first-page paths but do not remove deep-offset cost.
- **Search query shape:** employee and attendance filters use case-insensitive substring matches (`contains`) over IDs, names and emails. Ordinary B-tree indexes do not efficiently serve leading-wildcard substring search. No PostgreSQL trigram/full-text index was confirmed in the Prisma schema. This is a scale risk for large tenants; no query plan was obtained.
- **CPU and memory:** CSV employee import accepts a 5 MB file and processes rows sequentially, including validation and multiple DB operations per row; this bounds raw upload bytes but not request duration/row count. Payroll calculation materializes attendance/unpaid-leave rows and payroll records before persistence. Vendor CSV is the clearest unbounded response-generation path.
- No direct Prisma relation N+1 was observed in the inspected list/report paths; nested relations use `include`/`select`. Payroll has application-level N+1 as above.

## Frontend performance findings

- HR pages and dashboard/report widgets inspected are predominantly client components and fetch after hydration (`apps/web/src/app/**`, `apps/web/src/components/dashboard/**`, `apps/web/src/components/reports/ReportsDashboard.tsx`). This delays authenticated data until client JS and API calls complete. Public pages can benefit from server rendering, but authenticated pages depend on client cookie/session behavior; no boundary rewrite was made without runtime evidence and architecture review.
- Employee directory loads paginated data and locally sorts the current page (`EmployeeDirectory.tsx`), which bounds client sorting by page size but means displayed ordering is not global across server pages if the user expects a whole-directory sort.
- `DashboardAnalytics.tsx` and `ReportsDashboard.tsx` fetch separate report endpoints and have active/unmount guards. No AbortController is passed to `apiFetch`, so a superseded request can continue consuming API/database capacity even when its result is ignored. No request waterfall or duplicate-call measurement was collected.
- No large-image/document eager-loading defect or unbounded DOM list was confirmed in the inspected views. Document downloads use explicit user actions and object URLs are revoked on timers.
- `apps/web/package.json` has no frontend test suite (`test` reports “no tests yet”). No bundle analyzer or browser performance harness is configured. Dependencies include Next.js, React, and `lucide-react`; package size impact was not measured.

## Database/query findings

- The Prisma schema has substantial tenant-aware indexing and composite uniqueness (including attendance unique `(organizationId, employeeProfileId, date)`, employee unique tenant/id/code relationships, leave tenant/date indexes, and payroll period/record indexes). This is positive for tenant-constrained lookups.
- Several indexes are single-column where the hot path filters by tenant plus date/status/order. For example attendance also has `(organizationId, date)` and `(employeeProfileId, date)` and standalone `status`; query plans are needed before changing indexes. Candidate composite indexes must be confirmed against production-like synthetic distributions and write costs before migration.
- Case-insensitive substring search is not supported by the ordinary indexes seen in schema; no `EXPLAIN (ANALYZE, BUFFERS)` measurements are available.
- Connection pool limits/timeouts were not explicitly configured in checked-in runtime code or `.env.example`; deployments may supply Prisma URL parameters externally. Per-replica connection budget therefore cannot be verified from repository configuration. Establish a max-replica × per-pool connection budget against PostgreSQL capacity.
- No migration, schema change, or database write was performed.

## Reliability findings

- **Health/readiness:** `/health` is a process-level status; `/health/readiness` checks DB connectivity and required commerce/subscription schema capabilities and returns 503 when incomplete. Startup retries DB connection with bounded exponential delays and aborts after five attempts (`prisma.service.ts`). Shutdown hooks are enabled in `main.ts`.
- **Outbound integrations:** inspected email/provider requests use 10-second `AbortSignal.timeout`; payment/outbox code has explicit error tracking/retry state. This does not establish provider-level success rates or recovery behavior under real failures.
- **Outbox worker replicas:** `CommerceService` starts a timer-driven poller in every API process. Database outbox state is durable and can support replicas, but replica-safe claim/lease behavior and duplicate processing need focused concurrency verification. No shared scheduler/leader election was found. Polling every replica can increase DB load.
- **Process-local state:** `AuthController.attempts` and platform demo/invitation rate-limit maps are in-memory. Their size is bounded/expired in-process, but each replica maintains independent limits; clients can distribute requests across replicas and bypass the intended aggregate rate. Restart clears state. Shared rate limiting is required before relying on those limits in horizontally scaled deployments.
- **Idempotency/concurrency:** payment/order code includes persisted idempotency keys and unique event/outbox constraints. Attendance has a tenant/employee/date unique key, though its initial existence check is outside the create transaction; the DB uniqueness constraint remains the final race defense. Payroll period locking serializes period calculations but keeps the lock through all per-employee work.
- **Timeout/error handling:** fetch timeout controls were found for outbound calls. No global API request/database statement timeout policy was confirmed. A client disconnect does not appear to cancel Prisma work from the reviewed API wrapper paths.
- **Observability:** application logs and health endpoints exist, but no metrics/tracing instrumentation, request latency histograms, DB pool metrics, or saturation alert configuration was identified in the inspected configuration. Readiness does not measure dependency latency.

## Multi-replica and scalability assessment

Horizontal API scaling is **not evidenced as production-ready** by this repository review. Stateless request handling and persisted business data are compatible with replicas, but per-process rate limits are not shared; each replica starts its own outbox poller; and no configured distributed cache, queue lease service, or explicit connection budget is present. File storage behavior is configured separately in attendance/document storage code and requires deployment-specific shared/object-storage configuration to avoid local-disk divergence; no multi-replica upload test was run. Large organization dashboards and exports remain more likely bottlenecks than ordinary paginated CRUD.

This assessment is a static code-review conclusion, not an observed failure in a multi-replica deployment.

## Confirmed fixes and changed files

- `apps/api/src/attendance/attendance.service.ts` — database-side attendance summary aggregation; no API contract, permission, or tenant predicate changed.
- `apps/api/src/attendance/attendance.service.spec.ts` — mocks and assertions updated for the aggregate query shape.
- `audit-report/WORKSTREAM_G_PERFORMANCE_RELIABILITY.md` — this audit report.

No other implementation defect was changed because the remaining findings need workload characterization, query plans, or a separately reviewed pagination/export contract.

## Benchmark results

No benchmark or load test was run. No measurements are claimed. The repository’s local compose configuration targets `hrm_dev`; that environment was not started or touched. A dedicated isolated database plus synthetic tenant/employee/attendance/payroll datasets and controlled request generator are required to measure p50/p95 latency, DB query count, pool saturation, heap/RSS, and throughput safely.

## Verification and commands

Commands were run from the repository root. Exit codes are recorded as observed.

| Command | Exit code | Result |
|---|---:|---|
| `pnpm --filter @hrm/api typecheck` | 0 | Passed after the attendance summary edit. |
| `pnpm --filter @hrm/web typecheck` | 0 | Passed. |
| `pnpm --filter @hrm/api lint` | 0 | Passed with 264 existing warnings and 0 errors. |
| `git diff --check` | 0 | Passed; Git emitted line-ending conversion warnings for existing modified files. |
| `pnpm --filter @hrm/api test -- --runInBand src/attendance/attendance.service.spec.ts` | 0 | Focused suite passed: 1 suite, 33 tests. |
| `pnpm --filter @hrm/api test -- --runInBand` | 0 | 40 suites passed; 397 tests passed; 134.606 seconds Jest-reported duration. |

No web build was run because Next build may write `.next` output into a pre-existing generated directory, and bundle output is not needed to verify the focused backend change. No migration or live DB test was run.

## Blocked and unverified checks

- Synthetic benchmark/load test: blocked by lack of an isolated benchmark environment and safe generated dataset configuration. `hrm_dev` was explicitly excluded.
- Query plans/index efficacy: unverified without a dedicated populated database.
- Actual multi-replica rate-limit, outbox contention, file-storage, failover, and connection exhaustion behavior: unverified.
- Browser render performance, bundle size, real API call count, and frontend tests: unverified; no configured test/profiling harness or browser measurements were used.
- Production provider failure behavior and deployed proxy/request timeout settings: unverified; production services were not accessed.

## Remaining production risks and recommendations

1. Batch payroll inputs and minimize transaction duration while preserving the period lock, tenant predicates, and exactly-once persistence semantics.
2. Define bounded or streamed CSV export behavior and consider export jobs for very large tenants.
3. Profile report endpoints against isolated representative synthetic datasets; consolidate only after query plans and DB pool effects are measured.
4. Set explicit Prisma pool/timeouts per replica and calculate the deployment-wide connection budget.
5. Use shared/distributed rate-limit state and verify outbox row claiming/lease semantics under concurrent workers before scaling replicas.
6. Confirm persistent shared object storage for all upload paths in the deployment architecture.
7. Add request/DB latency, pool saturation, queue lag, heap, and error-rate metrics with readiness and alert thresholds.
8. Add cancellation/debouncing for superseded frontend searches and measure client bundle/runtime costs before changing rendering boundaries.


