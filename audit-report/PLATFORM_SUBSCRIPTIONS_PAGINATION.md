# Platform Subscriptions Pagination

## Design

The subscriptions page previously retrieved every organization by walking the paginated organizations endpoint, then made one subscription request per organization. This produced N+1 network calls and could duplicate or omit records when organizations were created, deleted, or reordered while page offsets were traversed.

Added `GET /platform/subscriptions`, which filters and paginates organizations server-side and returns each organization with its optional subscription, plan, and price in the same Prisma relation query. Count and data queries share one `where` object and run in a PostgreSQL `RepeatableRead` transaction so the total/page data describe a consistent database snapshot. Ordering is `createdAt DESC, id DESC`, with the unique organization ID as tie-breaker.

No schema changes or migrations were needed. Existing organization and per-organization subscription API contracts are unchanged. The new endpoint uses the existing `platform.tenants.view` permission; assignment and status changes still call the existing mutation endpoints protected by `platform.tenants.manage`.

## API contract

`GET /platform/subscriptions?page=1&limit=25&search=acme&status=ACTIVE`

- `page`: integer 1–10,000, default 1.
- `limit`: integer 1–100, default 25.
- `search`: optional, max 100 characters; trimmed and matched case-insensitively against organization name and slug.
- `status`: optional subscription status (`TRIAL`, `ACTIVE`, `PAST_DUE`, `SUSPENDED`, `CANCELLED`) or `UNASSIGNED`.
- Invalid values are rejected by the global validation pipe. Out-of-range page values in the allowed range are clamped to the last page; an empty result reports page 1 and totalPages 1.

Example response:

```json
{
  "data": [
    {
      "organization": {
        "id": "org-uuid",
        "name": "Acme",
        "email": "office@example.test",
        "slug": "acme",
        "status": "ACTIVE",
        "createdAt": "2026-01-01T00:00:00.000Z",
        "updatedAt": "2026-01-02T00:00:00.000Z"
      },
      "subscription": {
        "id": "subscription-uuid",
        "organizationId": "org-uuid",
        "planId": "plan-uuid",
        "priceId": "price-uuid",
        "status": "ACTIVE",
        "startsAt": "2026-01-01T00:00:00.000Z",
        "endsAt": null,
        "trialEndsAt": null,
        "plan": { "id": "plan-uuid", "key": "starter", "name": "Starter", "description": null },
        "price": { "id": "price-uuid", "billingInterval": "MONTHLY", "amountMinor": 1200, "currency": "USD", "version": 1 }
      }
    },
    { "organization": { "id": "org-2", "name": "Beta" }, "subscription": null }
  ],
  "meta": { "page": 1, "pageSize": 25, "total": 42, "totalPages": 2 }
}
```

The example omits some organization fields from the second row for brevity; actual rows include the selected organization fields. Existing `/platform/organizations` remains paginated with its prior envelope, and `/platform/organizations/:id/subscription` remains available and unchanged.

## Frontend behavior and compatibility

The Platform Admin Subscriptions page uses the new page endpoint instead of sequential organization traversal and per-organization requests. Its table search and status filter are server-side; Previous/Next controls use response metadata. The assignment form now has a debounced organization name/slug search, bounded to the existing organizations endpoint's 100-row maximum. Plan selection, price requirements, trial end, confirmation, status updates, success/error/loading states, and the informational payment disclaimer remain.

No other consumer of `fetchAllPlatformOrganizations` remained; that helper was removed. `fetchPlatformOrganizations` and all legacy API routes are preserved. The list endpoint only reads subscription fields needed by the current UI.

## Changed files

- `apps/api/src/platform/dto/platform-subscriptions-query.dto.ts` — bounded query DTO and status filter.
- `apps/api/src/platform/dto/platform-subscriptions-query.dto.spec.ts` — query validation coverage.
- `apps/api/src/platform/platform.controller.ts` — authorized read route.
- `apps/api/src/platform/platform.service.ts` — shared filters, stable ordering, joined payload, snapshot transaction.
- `apps/api/src/platform/platform.service.spec.ts` — pagination, search/status filtering, ordering, joined subscription data, and permission tests.
- `apps/web/src/lib/platform.ts` — response type/fetch helper and removal of all-pages helper.
- `apps/web/src/app/platform/subscriptions/page.tsx` — server-paginated table and bounded organization search.
- `audit-report/PLATFORM_SUBSCRIPTIONS_PAGINATION.md` — this report.

## Verification

Commands actually run:

| Command | Result |
| --- | --- |
| `pnpm --filter @hrm/api test --runInBand src/platform/platform.service.spec.ts src/platform/dto/platform-subscriptions-query.dto.spec.ts` | Exit 0; 2 suites, 42 tests passed. Service specs use mocked Prisma; no database integration was exercised. |
| `pnpm --filter @hrm/api typecheck` | Exit 0. |
| `pnpm --filter @hrm/web typecheck` | Exit 0. |
| `pnpm --filter @hrm/web lint` | Exit 0; reports existing warnings elsewhere in the application. No frontend test framework is configured (`apps/web` test script is a no-op). |
| `pnpm --filter @hrm/api lint` | Exit 1. ESLint failed to open a dependency file with Windows `EBUSY` (file locked); it did not produce lint findings. Retried after the concurrent lint run ended, with the same class of failure. |
| `pnpm --filter @hrm/api test --runInBand` | Exit 0; all 40 API suites and 370 tests passed. These are automated unit/service/controller tests; this does not establish live database behavior. |

No PostgreSQL integration test or browser test was run. No database, migration, seed, production service, environment secret, staging, commit, or push operation was used.

## Limitations and remaining risk

- Offset pagination still has page-boundary drift between separate user requests if the underlying organization set changes. A single page's count and data are snapshot-consistent, and deterministic ordering reduces instability; cursor pagination would be the next step if cross-request snapshot traversal is required.
- The organization selector requests only the first 100 matches for its current search. Highly non-distinctive search terms can still return a capped list; a dedicated organization search endpoint or selector pagination would address that edge case.
- Database execution of relation filters, transaction isolation, and response serialization remains unverified by these mocked unit tests. Browser interaction and responsive rendering also remain unverified.
