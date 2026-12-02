# PeoplePilot Enterprise Employee RBAC Fix Report

Date: 2026-11-30

## Executive result

The application code already contains the correct self-service RBAC for Assets, Helpdesk, and Training. The reported employee denial is caused by the isolated demo database being behind the code: migration `20261130130000_employee_experience_modules`, which creates the permission definitions and role grants, is still pending.

I did not apply the migration because this task explicitly prohibits migration application. No database records or migration history were modified.

## Root cause

The three employee routes require these permissions:

| Module | Employee permission | Management permission |
|---|---|---|
| Training | `training.self` | `training.manage` |
| Helpdesk | `helpdesk.self` | `helpdesk.manage` |
| Assets | `assets.self` | `assets.manage` |

The pending migration inserts these permission definitions and assigns them as follows:

- `employee`: `training.self`, `helpdesk.self`, `assets.self`, `ai.chat`
- `hr_manager`: self and management permissions, plus `helpdesk.internal`
- `org_admin`: self and management permissions

Because the migration is not applied to `hrm_demo_subscriptions`, existing organization roles can lack those permission records/grants. The frontend then correctly renders the access-denied state, and the backend permission guard/service correctly rejects the request. Enterprise entitlement alone is not intended to grant operation permissions.

## Entitlement and authorization flow

Access requires both independent checks:

1. `SubscriptionAccessGuard` maps `/assets`, `/helpdesk`, and `/training` to `asset-management`, `employee-helpdesk`, and `training-development`, respectively, and checks the organization’s active subscription entitlement.
2. `PermissionsGuard` checks the endpoint decorator, while `EmployeeExperienceService` repeats the operation permission check and derives the employee profile from authenticated `user.sub` and `user.orgId`.

The frontend mirrors this with `planModules` for sidebar visibility and route checks for `training.self`, `helpdesk.self`, and `assets.self`. This is defense in depth; it does not replace backend authorization.

## Files and code inspected

- `apps/web/src/components/layout/Sidebar.tsx`
- `apps/web/src/components/layout/AppShell.tsx`
- `apps/web/src/app/assets/page.tsx`
- `apps/web/src/app/helpdesk/page.tsx`
- `apps/web/src/app/training/page.tsx`
- `apps/api/src/employee-experience/employee-experience.controller.ts`
- `apps/api/src/employee-experience/employee-experience.service.ts`
- `apps/api/src/auth/guards/permissions.guard.ts`
- `apps/api/src/auth/guards/jwt-auth.guard.ts`
- `apps/api/src/auth/subscription-access.guard.ts`
- `apps/api/src/auth/auth.service.ts`
- `apps/api/src/dev/seed-subscription-demos.ts`
- `apps/api/prisma/migrations/20261130130000_employee_experience_modules/migration.sql`

No application RBAC source change was necessary: the route decorators, service ownership predicates, entitlement mappings, demo seed allowlists, and sidebar module keys are already consistent.

## Capabilities enforced

### Employee

- Training: view catalog/assigned training, enroll where allowed, start training, request completion review.
- Helpdesk: create tickets, view own tickets, reply to own tickets, upload permitted attachments, view non-internal conversation history.
- Assets: view assigned assets and own requests, submit issue/return requests, including `NEW`, `GOOD`, `FAIR`, or `DAMAGED` return condition.
- Cannot access management endpoints because those require `*.manage` permissions.
- Cannot access another employee’s records: queries use the authenticated employee profile and organization.

### HR Manager

- Organization training, helpdesk, and asset management through the corresponding `*.manage` permissions.
- Helpdesk internal notes require `helpdesk.internal`.
- Management queries are constrained to the authenticated organization.

### Organization Admin

- Organization-level management permissions are assigned by the role configuration and remain subject to the same organization scoping.
- Platform permissions are not copied into organization memberships.

## Security review

- Authentication is enforced by the global JWT/session guard.
- Organization membership is revalidated on each request.
- Employee identity is derived from the authenticated session; frontend employee IDs are not trusted for self-service reads.
- Composite organization predicates prevent cross-tenant access.
- Helpdesk ticket authorization restricts employees to tickets belonging to their own employee profile.
- Administrative endpoints require management permissions.
- Enterprise subscription checks remain separate from role permissions.
- No permission was granted to all employees and no guard was weakened.

## Verification

Passed:

```text
pnpm --filter @hrm/api typecheck
pnpm --filter @hrm/web typecheck
pnpm --filter @hrm/api exec jest src/employee-experience/employee-experience.service.spec.ts --runInBand
pnpm --filter @hrm/api exec jest src/auth/subscription-access.guard.spec.ts src/auth/guards/jwt-auth.guard.spec.ts --runInBand
```

Results:

- Backend TypeScript: passed.
- Frontend TypeScript: passed.
- Employee-experience authorization suite: 1 suite, 4 tests passed.
- Subscription and JWT guard suites: 2 suites passed.
- Existing tests cover employee management denial, authenticated organization/profile scoping, HR organization queue scoping, Professional entitlement denial, Enterprise entitlement allowance, and stale-token permission refresh.

## Database safety and migration status

The only inspected database target was positively pinned to:

```text
127.0.0.1:15432/hrm_demo_subscriptions, schema public
```

Read-only Prisma status reported these pending migrations:

```text
20261130110000_public_recruitment
20261130130000_employee_experience_modules
20261130150000_asset_return_condition
```

The employee-experience migration uses `ON CONFLICT DO NOTHING` for permission definitions and role-permission assignments, so it is designed to avoid duplicate permission records. It must still be applied by a separately authorized operator before the demo employee can receive the missing grants.

No migration, reset, `db push`, table modification, `hrm_dev` access, or production access was performed.

## Remaining blocker and authorized next step

The RBAC code is ready, but the demo database cannot reflect the employee-experience permissions until the pending migrations are applied in chronological order. After an approved backup and separate authorization, run the repository’s guarded demo deployment command against only `127.0.0.1:15432/hrm_demo_subscriptions`.

Until then, live Enterprise employee access cannot honestly be claimed as working. No live browser or authenticated API verification was performed because the required migration state is not present and the API environment has also previously been blocked by Prisma Client engine-generation issues.
