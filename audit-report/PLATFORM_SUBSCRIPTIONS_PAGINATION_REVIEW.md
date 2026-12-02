# Platform Subscriptions Pagination Review

Review date: 2026-11-19  
Scope: `PLATFORM_SUBSCRIPTIONS_PAGINATION.md`, `PLATFORM_ORGANIZATIONS_PAGINATION_REVIEW.md`, and the current API, Prisma, frontend, and test implementation. No application, database, migration, or environment files were changed.

## Decision

**ACCEPT WITH FOLLOW-UP**

The new endpoint removes the all-organizations/N+1 loading pattern, enforces Platform Admin read access, returns a bounded page with subscription relations, and uses a stable order and per-request repeatable-read snapshot. I found no data multiplication issue in the schema/query design. Follow up on a confirmed mismatch between displayed derived `EXPIRED` state and filter choices, and protect the page UI against overlapping stale responses. Offset pagination's between-request drift is an acceptable limitation for this interactive list unless users require snapshot traversal or export semantics.

## Confirmed defects

### Low — displayed expired state cannot be selected as a filter

- `apps/web/src/app/platform/subscriptions/page.tsx:17-22` computes and displays `EXPIRED` for an underlying `TRIAL` or `ACTIVE` subscription whose relevant expiry date has passed.
- The status filter at `apps/web/src/app/platform/subscriptions/page.tsx:210` offers stored enum statuses and `UNASSIGNED`, but no `EXPIRED` option.
- The API DTO at `apps/api/src/platform/dto/platform-subscriptions-query.dto.ts:9-13,35-36` also validates only persisted `SubscriptionStatus` values plus `UNASSIGNED`; the service at `apps/api/src/platform/platform.service.ts:150-153` filters the persisted status field.
- Consequently, a user filtering for `ACTIVE` can see rows displayed as `EXPIRED`, while there is no way to ask for all displayed-expired rows. This is a confirmed UI/API semantics mismatch, not a database corruption risk.
- Recommended fix: either label the control as “Stored subscription status” and document that expiry is derived, or implement a derived `EXPIRED` filter using the same expiry rules as `currentStatus()` and cover the date boundaries with tests.

## Potential risks

### Medium — overlapping list requests can overwrite newer filter/page results

- `apps/web/src/app/platform/subscriptions/page.tsx:50-68` starts a list request from an effect whenever `page` or `filters` changes. There is no `AbortController` or request sequence guard.
- The filter form remains enabled while a request is loading (`:209-212`), so a slower earlier request can resolve after a newer filter request and overwrite `rows` and `meta` with stale results. This was identified by control-flow inspection; no browser reproduction was run.
- Recommended fix: ignore results from superseded requests (request ID/generation guard) or cancel the previous request, and add a UI test if the app gains a frontend test harness.

### Low/Medium — offset pages can drift between requests

- `apps/api/src/platform/platform.service.ts:157-163` uses a count-derived offset (`skip`) and `take`. Ordering is deterministic, but it is not a cursor.
- If an organization is inserted or deleted before the next requested offset after a user changes pages, rows can repeat or be skipped. `RepeatableRead` only shares a snapshot for the count and page data within one HTTP request; it cannot preserve a snapshot across separate clicks/requests.
- For this interactive admin table, this is an acceptable limitation at ordinary churn levels. Cursor pagination is justified if users need reliable traversal of a changing large list, exports, or exact once-only processing. A cursor plus a continuation stack for Previous would be a suitable follow-up; merely switching to cursor pagination still would not provide a durable cross-request snapshot if rows are deleted.

### Low — organization selector is bounded but may omit matches beyond its cap

- `apps/web/src/app/platform/subscriptions/page.tsx:70-83` calls `fetchPlatformOrganizations({ page: 1, limit: 100, search })` after a 250 ms debounce. The API DTO caps the request at 100 (`apps/api/src/platform/dto/platform-organizations-query.dto.ts`, organizations query DTO); it does not retrieve all organizations.
- Search is consistently by organization name/slug, case-insensitively and after trimming, in both the selector's organizations endpoint and the subscriptions endpoint. The selector intentionally does not apply subscription-status filtering because it is choosing an organization for assignment.
- When more than 100 organizations match a broad selector query, only the first page is selectable. This is bounded and not an unbounded-call defect. Consider a dedicated selector with cursor paging or a smaller result limit if broad searches are common.

### Low — deep page offsets and exact counts may become expensive at scale

- The DTO allows `page` up to 10,000 and `limit` up to 100 (`apps/api/src/platform/dto/platform-subscriptions-query.dto.ts:5-7,17-27`). At the maximum page, the database may skip close to one million rows, and every request also performs a count.
- This is bounded but can be expensive for a sufficiently large organization table. No performance or query-plan measurement was run, so this is a scaling risk rather than a measured regression. Add cursor pagination or use query-plan evidence if tenant counts approach this range.

## Acceptable limitations

- **Joined data / no accidental organization duplication:** the endpoint starts from `Organization.findMany` and selects `tenantSubscription`, `plan`, and `price` as relations (`apps/api/src/platform/platform.service.ts:159-175`). `Organization.tenantSubscription` is optional one-to-one (`apps/api/prisma/schema.prisma:122`), and `TenantSubscription.organizationId` is `@unique` (`:1006-1014`). `TenantSubscription.plan` and optional `price` are each to-one relations (`:1008-1014`); `PlanPrice.id` is unique (`:1466-1479`). This shape cannot multiply an organization result because of a one-to-many join. The method maps each returned organization to exactly `{ organization, subscription }` (`platform.service.ts:177-179`). This is source/schema evidence; SQL execution and returned rows were not checked against a real database.
- **Count and page filters:** one `where` object is constructed for trimmed name/slug search and subscription status, then passed unchanged to both `organization.count` and `organization.findMany` (`platform.service.ts:144-163`). `UNASSIGNED` uses `tenantSubscription: { is: null }`; persisted status uses the same relation's `is.status` condition. No separate count filter exists to drift from the data filter.
- **Stable order:** `[createdAt DESC, id DESC]` (`platform.service.ts:161-163`) gives a unique tie-breaker because organization `id` is the primary key (`schema.prisma:92-103`). It is deterministic for a given snapshot.
- **RepeatableRead support:** the datasource provider is PostgreSQL (`schema.prisma:9-12`); API manifests and lockfile pin Prisma and `@prisma/client` to 6.19.3 (`apps/api/package.json:29,50`, `pnpm-lock.yaml:1005,3367`). Prisma ORM v6 documentation supports transaction-level `RepeatableRead` for PostgreSQL and interactive transactions; see [Prisma ORM v6 transaction isolation documentation](https://www.prisma.io/docs/orm/v6/prisma-client/queries/transactions). The service passes `Prisma.TransactionIsolationLevel.RepeatableRead` as the second `$transaction` argument (`platform.service.ts:155-181`), and a unit assertion verifies that option (`platform.service.spec.ts:226`). The compatibility is supported by source/version/documentation; a live PostgreSQL transaction was not run.
- **Authorization and mutations:** the new route is under `PlatformController`'s `PlatformGuard` and `platform.tenants.view` permission (`apps/api/src/platform/platform.controller.ts:56,71-78`); the service additionally checks `platform.tenants.view` before querying (`platform.service.ts:142-143`). Existing assignment and status mutations still use `platform.tenants.manage` at `platform.controller.ts:277-300` and repeat checks in `platform.service.ts:603-604,660-662`. The subscriptions page still calls those existing mutation clients (`apps/web/src/lib/platform.ts:106-107`; page `:116-145`). No mutation contract was changed.
- **Loading, empty and error behavior:** the table exposes loading status (`page.tsx:219`), an empty-filter message (`:229`), and an error alert plus failed-load table message (`:169,230`). Page buttons disable while loading and use response metadata (`:235-236`). If a request fails after prior success, existing rows remain visible with the error alert; this is stale-data presentation but the error is surfaced.
- **Network call scaling:** the table calls one paginated subscriptions request and one plans request per load (`page.tsx:50-55`); each organization selector search makes one bounded organizations request (`:76`). There is no longer one subscription HTTP request per organization or sequential traversal of all organization pages. Plans are re-fetched on each table page/filter load; this is avoidable extra traffic but not N+1.
- **Existing route consumers:** `fetchOrganizationSubscription` still has a separate use in the organization detail page (`apps/web/src/app/platform/organizations/[id]/page.tsx:22`), and its route remains available. This is not a subscriptions-table fan-out.
- **Frontend test availability:** `apps/web/package.json:11` defines `test` as `echo "no tests yet" && exit 0`; no frontend test coverage exists for the selector or table interactions.

## Test coverage and verification

The API unit specs cover query defaults, maximum limit, invalid page/limit/status/search, search plus `ACTIVE` filtering, exact shared `where`, stable sort, skip/take, joined relation mapping, `UNASSIGNED`, page clamp, empty result metadata, permission denial before organization queries, and RepeatableRead option (`apps/api/src/platform/dto/platform-subscriptions-query.dto.spec.ts:10-37`; `apps/api/src/platform/platform.service.spec.ts:206-248`). These are mocked service/DTO tests. They do not prove route-level Nest validation, PostgreSQL relation execution, transaction snapshot semantics, serialization, or UI race behavior. The specs also do not exercise actual HTTP request counts, selector >100 matches, exact-multiple page totals, expiry filter semantics, or result races.

Commands run during this review:

| Command | Result |
| --- | --- |
| `pnpm --filter @hrm/api lint` | Exit 0 on review rerun; 262 warnings, 0 errors. Earlier `EBUSY` failures are not reproducible now. |
| `pnpm --filter @hrm/api exec eslint src/platform/platform.controller.ts src/platform/platform.service.ts src/platform/platform.service.spec.ts src/platform/dto/platform-subscriptions-query.dto.ts src/platform/dto/platform-subscriptions-query.dto.spec.ts` | Exit 0; 37 warnings, 0 errors. Warnings include existing `any` and unused declarations in the broader files; the new DTO produced none. |
| `pnpm --filter @hrm/web lint` | Exit 0; warnings reported in other app files; no warning was emitted for the subscriptions page in output. |
| `pnpm --filter @hrm/api test --runInBand src/platform/platform.service.spec.ts src/platform/dto/platform-subscriptions-query.dto.spec.ts` | Exit 0; 2 suites, 42 tests passed. These use mocked Prisma. |
| `pnpm --filter @hrm/api exec prisma -v` | Exit 1. Prisma printed client/CLI version 6.19.3, but its Windows schema-engine binary failed to spawn with `EPERM`; this did not access a database. Version pins were independently read from manifests and lockfile. |
| `pnpm --filter @hrm/web exec eslint src/app/platform/subscriptions/page.tsx src/lib/platform.ts` | Exit 1 because ESLint 9 standalone was not available/configured in the web workspace. The configured `next lint` command above is the relevant web lint check and passed. |

No database, migration, seed, production service, or browser/E2E test was run in this review. Prior implementation report records successful API/web typechecks and the full API unit suite, but those checks were not rerun here.

## ESLint EBUSY investigation

The prior implementation report records API lint attempts failing with `EBUSY` while opening files under the pnpm virtual store. In this review, `pnpm --filter @hrm/api lint` completed successfully (exit 0; 262 warnings), and the changed API source subset also completed (exit 0). Thus the lock is not currently reproducible. The repository is inside OneDrive, and process inspection showed several long-lived Node processes, but the available environment had no `handle.exe`/`handle64.exe` utility to identify which process, if any, owned a file handle. The evidence does not establish OneDrive or any specific process as the cause. No processes were terminated and no files were deleted. If EBUSY returns, capture the exact failed path and use Windows Resource Monitor/Process Explorer handle search to identify the holder before taking action; do not terminate an unidentified process.

## Release blockers

No confirmed authorization, relation-cardinality, or per-request filter/count defect was found in source. No database or browser result is claimed. The derived-expiry filter mismatch and stale-response race should be fixed or explicitly accepted before relying on this page for time-sensitive subscription operations. The offset/selector-cap limitations are follow-up scalability decisions, not blockers for a typical interactive Platform Admin table.
