# PeoplePilot Employee Modules Integration Report

Date: 2026-11-30

## Navigation changes

Updated `apps/web/src/components/layout/Sidebar.tsx`.

- Removed the employee-only `Workplace` navigation group.
- Added the three existing modules directly after `My Reports` and before the `Company`/`Settings` section:
  - Asset Management → `/assets`
  - Helpdesk → `/helpdesk`
  - Training & Development → `/training`
- Preserved existing employee links, icons, collapse behavior, responsive behavior, active states, and non-employee navigation.
- Entitlement filtering still uses `user.planModules`; no frontend-only access grant was added.

## Module audit and fixes

### Asset Management

Existing employee APIs use authenticated organization and employee-profile resolution in `EmployeeExperienceService.myAssets` and `createAssetRequest`. Queries scope both organization and employee profile, preventing cross-employee asset access. Management APIs remain protected by `assets.manage` and are not exposed to employees.

Fixed the return-condition gap:

- Added employee return-condition selection to the asset request UI.
- Added validated `returnCondition` to `AssetRequestDto`.
- Persisted the selected condition on `AssetRequest`.
- HR resolution uses the HR-selected condition first, then the employee-requested condition, then the current asset condition.
- Added migration `apps/api/prisma/migrations/20261130150000_asset_return_condition/migration.sql`.

The migration is authored but was not applied to any database.

### Employee Helpdesk

Existing implementation was retained. Employees use `/helpdesk/me`, `POST /helpdesk`, ticket detail, comments, and attachment routes. `authorizedTicket` derives the employee profile from the authenticated user and requires the same organization, so another employee’s ticket ID returns not found. Manager status/assignment updates remain protected by `helpdesk.manage`; internal notes remain protected by `helpdesk.internal`.

### Training & Development

Existing implementation was retained. Employee endpoints provide assigned training, published catalog, enrollment, progress, and completion-request actions. Every employee operation resolves the authenticated employee profile and organization. Management program creation, assignment, archiving, and completion verification remain protected by `training.manage`.

## Security and entitlement enforcement

- Backend global JWT, tenant, permission, and subscription guards remain active.
- Enterprise module routes remain mapped to `asset-management`, `employee-helpdesk`, and `training-development` in the subscription access guard.
- Professional users are denied by backend entitlement checks even if they manually open the routes or call the APIs.
- Employee self-service queries do not trust employee IDs or organization IDs from the frontend.
- HR and Organization Admin management permissions were preserved.

## Files changed

- `apps/web/src/components/layout/Sidebar.tsx`
- `apps/web/src/app/assets/page.tsx`
- `apps/api/prisma/schema.prisma`
- `apps/api/prisma/migrations/20261130150000_asset_return_condition/migration.sql`
- `apps/api/src/employee-experience/employee-experience.dto.ts`
- `apps/api/src/employee-experience/employee-experience.service.ts`

## Verification

Passed:

- Frontend TypeScript: `pnpm --filter @hrm/web typecheck`
- Backend TypeScript: `pnpm --filter @hrm/api typecheck`
- Focused backend tests: 51 passed across:
  - `src/employee-experience/employee-experience.service.spec.ts`
  - `src/auth/subscription-access.guard.spec.ts`
  - `src/config/env.validation.spec.ts`
- `git diff --check`: passed for the changed module, schema, migration, and sidebar files.

Not performed or unavailable:

- Production build: not run in this verification pass.
- Live API verification for Enterprise employee access, cross-employee denial, and Professional-plan denial: unavailable because the demo API was not running.
- Browser verification of the sidebar and all three pages: unavailable because no browser/demo frontend session was running.
- Database migration: intentionally not applied; no database was reset or modified.

No `hrm_dev` or production configuration/data was changed.

## Remaining issue

The new `returnCondition` migration must be applied only to the confirmed isolated demo/staging database before exercising the employee return-request form against a live API. Until then, the existing database schema will not contain the new nullable column.
