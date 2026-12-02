# Platform Organizations Pagination

Date: 2026-11-18  
Scope: bound `GET /platform/organizations` retrieval and update all in-repository consumers. No schema or migration changes.

## Implementation

- Added `PlatformOrganizationsQueryDto` with defaults `page=1`, `limit=25`; page is an integer from 1 through 10,000, limit is an integer from 1 through 100. `search` is optional and capped at 100 characters; `status` must be a valid `OrganizationStatus`. The existing global transforming/validating Nest `ValidationPipe` applies this DTO, so malformed values return the API's standard validation error response.
- The service builds one Prisma `where` filter for both count and page data. It preserves optional name/slug substring search and organization status filtering, using case-insensitive name/slug matches. It retains newest-created-first ordering and adds ID as a deterministic tie-breaker.
- Count and row retrieval execute in one Prisma interactive transaction. The rows use Prisma `skip` and `take` with a validated maximum. An out-of-range page is clamped to the last page; empty results report page 1 and totalPages 1.
- The response now uses the existing API pagination shape `{ data, meta: { page, pageSize, total, totalPages } }`. This replaces the previous bare array. All in-repository `fetchPlatformOrganizations` call sites were found and updated: the Organizations page consumes one page, while Subscriptions uses a helper that requests sequential bounded pages to preserve its all-organizations behavior. External consumers of the old array response must update to the envelope.
- The Organizations page now applies server-side search/status filters, has explicit Apply/Clear controls, displays loading, error, and empty states, and provides previous/next navigation and counts.
- Platform permission enforcement remains in the controller decorator and service `assertAccess`; no tenant/platform authorization behavior changed.

## API contract

Defaults:

```http
GET /platform/organizations
```

Equivalent request: `GET /platform/organizations?page=1&limit=25`

Filtered page:

```http
GET /platform/organizations?page=2&limit=25&search=Acme&status=ACTIVE
```

Example response (organization fields abbreviated):

```json
{
  "data": [
    {
      "id": "org-id",
      "name": "Acme",
      "slug": "acme",
      "status": "ACTIVE",
      "_count": { "memberships": 8, "employeeProfiles": 7 }
    }
  ],
  "meta": {
    "page": 2,
    "pageSize": 25,
    "total": 54,
    "totalPages": 3
  }
}
```

`limit=101`, `page=0`, fractional values, page over 10,000, invalid status, or search over 100 characters are rejected by DTO validation rather than silently expanded. A request beyond the last page is served as the last available page and its metadata reports that effective page.

## Callers and compatibility

`rg` caller inspection found two runtime consumers of `fetchPlatformOrganizations`:

1. `apps/web/src/app/platform/organizations/page.tsx` — requests its current page and active search/status filters.
2. `apps/web/src/app/platform/subscriptions/page.tsx` — now calls `fetchAllPlatformOrganizations`, which fetches 100 at a time until metadata says all pages were read. The per-query database work remains bounded; this preserves its existing organization selector and subscription rows.

`apps/web/src/app/platform/page.tsx` displays a separate recent-organizations dashboard field from the overview endpoint; it does not call this endpoint. Organization detail and status endpoints are unchanged.

The API response shape is a documented breaking change for consumers outside this repository that assumed a bare array. No external API clients were present in the source search. Existing in-repository consumers are updated. Search/status semantics remain name-or-slug case-insensitive substring matching and exact status matching; sorting remains createdAt descending with a stable ID tie-breaker.

## Files changed for this task

- `apps/api/src/platform/dto/platform-organizations-query.dto.ts` — query defaults and validation bounds.
- `apps/api/src/platform/dto/platform-organizations-query.dto.spec.ts` — DTO validation tests.
- `apps/api/src/platform/platform.controller.ts` — binds query DTO to the existing guarded route.
- `apps/api/src/platform/platform.service.ts` — matching filters, count, transaction, deterministic order, `skip`/`take` and metadata.
- `apps/api/src/platform/platform.service.spec.ts` — defaults, filters, bounds, page clamp/empty boundary, response metadata.
- `apps/web/src/lib/platform.ts` — paginated types, fetch helper and all-pages helper.
- `apps/web/src/app/platform/organizations/page.tsx` — paginated filtered listing and states/navigation.
- `apps/web/src/app/platform/subscriptions/page.tsx` — preserves all-organization subscription behavior with bounded page requests.
- `audit-report/PLATFORM_ORGANIZATIONS_PAGINATION.md` — implementation record.

The controller, service spec and web files already had unrelated uncommitted changes from earlier work; those changes were preserved. No unrelated modules were refactored.

## Tests and checks

| Command | Exit | Result |
|---|---:|---|
| `pnpm --filter @hrm/api test --runInBand src/platform/platform.service.spec.ts src/platform/dto/platform-organizations-query.dto.spec.ts` (first run) | 1 | Service suite passed; DTO suite initially failed because the isolated test lacked `reflect-metadata`. The test imports it explicitly now. |
| Same focused command, after adding the test setup import | 0 | 2 suites / 41 tests passed. |
| `pnpm --filter @hrm/api test --runInBand` | 0 | 39 suites / 359 tests passed. One commerce test logs its expected mocked retry-path error while passing. |
| `pnpm --filter @hrm/api typecheck` | 0 | Passed. |
| `pnpm --filter @hrm/web typecheck` | 0 | Passed after UI changes. |
| `pnpm --filter @hrm/api lint` | 0 | 262 warnings, no errors; warning count matches prior review. |
| `pnpm --filter @hrm/web lint` | 0 | Passed with existing warnings and the `next lint` deprecation notice. |
| `pnpm exec prettier --check` on all eight touched source files | 1 | Existing formatting differences were reported across those already modified files; no broad formatting rewrite was applied. |
| `pnpm exec prettier --write` on the two newly added DTO files | 0 | Formatted only the new DTO and its new spec. |
| `pnpm exec prettier --check` on those two DTO files | 0 | Passed. |
| `git diff --check` on task source paths | 0 | No whitespace errors; Git reported existing LF-to-CRLF normalization warnings for some modified files. |

API and web typechecks/lint were run again after the corresponding source changes. The full API suite passed after the DTO test setup fix. No browser test harness was available/run for the Platform Admin UI.

## Remaining risks

- Response contract changes from array to pagination envelope. All known internal callers are updated, but independently deployed/external clients must be identified and updated before rollout.
- Offset pagination can shift between user requests when organizations are inserted/deleted. Stable order prevents tie ambiguity; it does not provide a snapshot across separate HTTP requests.
- Count and rows use the same filter within an interactive transaction. The default transaction isolation can still observe concurrent writes according to PostgreSQL's isolation behavior; metadata is a current count, not a durable snapshot.
- The subscriptions page still loads all organizations by requesting multiple bounded pages, then fetches subscriptions per organization as it did previously. This avoids one unbounded Prisma query but can remain expensive at very large tenant counts; a separately paginated subscriptions API would be a future task.
- No actual PostgreSQL integration query, browser interaction, build, migration, or production/provider access was performed. Unit mocks verify Prisma arguments and response assembly, not runtime query plans or rendered UX.

## Safety confirmation

No database was accessed or modified; no migration or seed command ran. No files were staged, committed or pushed. Existing unrelated worktree changes were preserved.
