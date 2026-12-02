# Leave Types Fix Execution Report

**Date:** 2026-11-18  
**Workspace:** `C:\Users\akash\OneDrive\Desktop\HRM software`

## Root cause

The connected `hrm_dev` database has three organizations and zero non-deleted leave types, zero active leave types, zero leave balances, and zero leave applications. The leave schema and leave migrations are present and applied, but no leave type seed/default-policy process exists. The application’s empty state was therefore accurate; there was no leave data to display.

The workflow also had two code defects: query strings were converted with JavaScript `Boolean()`, making `"false"` truthy, and employees with `leave.view` could request inactive types with `activeOnly=false`. Leave type configuration was visible in the UI without a permission-gated form, and Platform Admin had no organization-specific inspection endpoint.

## Changes

- `apps/api/src/leave/dto/query-leave-types.dto.ts` parses `true` and `false` explicitly and leaves invalid values for validation to reject.
- `apps/api/src/leave/leave.service.ts` limits inactive-type visibility to users with `leave.manage.types`; keeps all type/application/balance queries organization-scoped; returns application and balance usage counts; normalizes codes and names; prevents code reuse even after soft deletion; and translates unique-code races to a conflict response. New applications already validate active type status and retain the existing overlap, balance reservation, and approval workflow.
- `apps/api/src/leave/dto/create-leave-type.dto.ts` and `update-leave-type.dto.ts` trim and normalize values and validate names/codes. Creation requires HR/Admin to explicitly set paid status and annual entitlement.
- `apps/api/src/platform/platform.controller.ts` and `platform.service.ts` add `GET /platform/organizations/:id/leave-types`, protected by `platform.tenants.view` and scoped to the requested organization. It returns that organization’s configuration and usage only.
- `apps/web/src/app/leave/types/page.tsx` shows management controls only to users with `leave.manage.types`, shows active types to other readers, displays usage, and supports activation as well as deactivation. First-time setup asks an authorized manager to enter policy values explicitly.
- `apps/web/src/app/leave/apply/page.tsx` keeps API errors distinct from a genuine empty result and links authorized managers to setup. Active types continue to load from the authenticated organization’s API.
- `apps/web/src/app/platform/organizations/[id]/page.tsx` displays leave policy and usage for the selected organization. `apps/web/src/lib/leave.ts` and `apps/web/src/lib/platform.ts` expose the response types and API call.
- Added `apps/api/src/leave/dto/query-leave-types.dto.spec.ts` and leave service coverage for inactive type visibility.

## Defaults and data safety

No organization leave types are auto-created or seeded. The project has no approved policy values from which to safely infer a type’s paid status or annual entitlement. An authorized organization admin or HR manager can start setup from the Leave Types page and must choose both values; there is no default policy import. Duplicate codes are rejected, and code comparisons are normalized. No schema or migration change was needed.

No database rows were inserted, updated, or deleted. The database inspection found 3 organizations, 0 leave types, 0 balances, and 0 applications. Leave migrations are applied. The read-only migration status found 18 migrations and one unrelated pending migration: `20261117180000_manual_customer_provisioning`.

Leave duration continues to use the existing inclusive calendar-day rule (or 0.5 for a half day). The project has no holiday/weekend calendar model or leave working-day policy to apply.

## Permissions and isolation

- Organization Admin and HR Manager role grants in the live database include `leave.view` and `leave.manage.types`.
- Employee grants include `leave.view` but not `leave.manage.types`; inactive types are hidden server-side regardless of query parameters, and employees cannot access create/update/deactivate routes.
- Platform Admin inspection requires `platform.tenants.view` and returns types for one explicit organization. Tenant types are never combined in a platform-wide list.
- Leave API lookups filter by the caller’s organization. Employee application creation still resolves the caller’s own profile and rejects cross-employee access without delegated authority.

## Checks

- Focused leave API tests: **3 suites, 43 tests passed**.
- API typecheck: passed.
- Web typecheck: passed.
- Prisma schema validation: passed.
- Nest API compilation (`pnpm --filter @hrm/api exec nest build`): passed.
- Web production build: passed; generated all 61 static pages. Existing unrelated lint warnings remain in other application files.
- `git diff --check`: passed before the workspace’s concurrent Git state update.
- Read-only Prisma migration status: completed; leave migrations applied, one unrelated provisioning migration pending.

The full API build command was also attempted. It stopped during Prisma Client regeneration with Windows `EPERM` while renaming `query_engine-windows.dll.node`; the Nest compilation itself passed using the existing generated client.

## Remaining work

- No live browser/API end-to-end run was performed with separate Platform Admin, Organization Admin, HR Manager, and Employee sessions. The role grants were checked in the database and API authorization is covered by unit tests, but the task’s full separate-account workflow matrix remains to be exercised.
- No approved standard leave policy was available, so there is no one-click named policy bundle or automated initialization. HR/Admin must create the organization’s chosen types in the setup form and select policy values.
- If the organization expects weekends or holidays excluded from leave duration, define and persist its calendar rules before changing the current calendar-day calculation.
- The unrelated pending provisioning migration was left unapplied.
