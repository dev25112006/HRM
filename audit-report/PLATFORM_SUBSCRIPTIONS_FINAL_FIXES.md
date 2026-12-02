# Platform Subscriptions Final Fixes

Date: 2026-11-19  
Result: **PASS for the two requested source fixes; database and browser behavior remain unverified.**

## Changes

### Derived `EXPIRED` status filter

- `apps/api/src/platform/dto/platform-subscriptions-query.dto.ts` accepts `EXPIRED` as a query filter value.
- `apps/api/src/platform/platform.service.ts` filters expired trial subscriptions where `trialEndsAt` is strictly earlier than the API server's current time. For non-trial subscriptions it checks `endsAt` and excludes `TRIAL`, `CANCELLED`, and `SUSPENDED`. These rules match the Subscriptions page's existing `currentStatus()` logic (`TRIAL` uses `trialEndsAt`; other statuses use `endsAt`; cancelled and suspended are never derived as expired).
- `apps/web/src/app/platform/subscriptions/page.tsx` adds `Expired` to the list filter choices. It is deliberately absent from the mutation status choices because it is derived, not a persisted subscription status.
- API tests validate the query DTO and the generated expiry predicates. Fixture checks cover expired and non-expired trial and active subscriptions, the exact-time boundary, and excluded cancelled subscriptions.

The count and page data continue using the same `where` filter within the existing `RepeatableRead` transaction. Authorization and mutation permissions are unchanged.

### Stale list responses

- `apps/web/src/app/platform/subscriptions/page.tsx` assigns each list load a monotonically increasing generation. Only the current generation may update rows, metadata, plans, error, or loading state.
- Effect cleanup invalidates in-flight work when page/filter dependencies change or the page unmounts. This also prevents an older request's `finally` block from clearing the newer request's loading indicator.
- Requests are not physically aborted; superseded responses are ignored. This avoids new dependencies and does not change API contracts.

## Files changed

- `apps/api/src/platform/dto/platform-subscriptions-query.dto.ts`
- `apps/api/src/platform/dto/platform-subscriptions-query.dto.spec.ts`
- `apps/api/src/platform/platform.service.ts`
- `apps/api/src/platform/platform.service.spec.ts`
- `apps/web/src/app/platform/subscriptions/page.tsx`
- `audit-report/PLATFORM_SUBSCRIPTIONS_FINAL_FIXES.md`

No schema, migration, dependency, or environment file was changed.

## Verification

| Command                                                                                                                                                                                                                    | Exit code | Result                                                                                                                                                                   |
| -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------: | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `pnpm --filter @hrm/api test --runInBand src/platform/platform.service.spec.ts src/platform/dto/platform-subscriptions-query.dto.spec.ts`                                                                                  |         0 | 2 suites passed; 45 tests passed. Tests mock Prisma and validate the emitted filter; they do not execute against PostgreSQL.                                             |
| `pnpm --filter @hrm/api typecheck`                                                                                                                                                                                         |         0 | Passed after final API test edits.                                                                                                                                       |
| `pnpm --filter @hrm/web typecheck`                                                                                                                                                                                         |         0 | Passed after the request-generation change.                                                                                                                              |
| `pnpm --filter @hrm/api exec eslint src/platform/platform.service.ts src/platform/platform.service.spec.ts src/platform/dto/platform-subscriptions-query.dto.ts src/platform/dto/platform-subscriptions-query.dto.spec.ts` |         0 | 32 warnings, 0 errors. Warnings are existing `any` usage and an unused parameter elsewhere in the broader service/spec files; no warning points to the new expiry logic. |
| `pnpm --filter @hrm/web lint`                                                                                                                                                                                              |         0 | Passed with existing repository warnings and the `next lint` deprecation notice; no warning was emitted for the subscriptions page.                                      |
| `pnpm --filter @hrm/web exec next lint --file src/app/platform/subscriptions/page.tsx`                                                                                                                                     |         0 | No ESLint warnings or errors for the changed page.                                                                                                                       |

No frontend test framework is configured for this page; the web package test script is a no-op. No browser/E2E test or PostgreSQL integration test was run, so HTTP serialization, Prisma's actual relation-filter execution, and interactive race behavior were not independently exercised.

## Remaining limitations

- API tests assert the Prisma filter structure and exercise fixture semantics in the unit test; actual matching against a PostgreSQL database remains unverified.
- Expiry uses API server time in the query and browser time in the existing display helper. A material clock skew or a date passing between the API query and render could briefly change a row's derived display status.
- Generation guards prevent stale UI updates but do not cancel network/database work already underway.
- No production services, database, migrations, staging, commit, or push were used. No files were staged.
