# PeoplePilot Enterprise HR Manager Modules and AI Fix Report

Date: 2026-11-30

## Implemented result

The Enterprise HR Manager now has the existing Asset Management, Employee Helpdesk, and Training & Development routes in the main navigation, subject to both management permission and Enterprise entitlement. The existing AI widget is now rendered for authorized Enterprise HR Managers as well as employees.

## Root causes

1. The shared `mainNav` contained no entries for `/assets`, `/helpdesk`, or `/training`; those routes existed only in the employee-specific navigation.
2. `AppShell` rendered the AI widget only when `user.role === 'employee'`.
3. `EmployeeAiService` rejected every non-employee role, so HR Managers could not use the existing AI endpoint.
4. The HR Manager demo seed allowlist omitted `ai.chat`.
5. The isolated demo database is behind the code: `20261130130000_employee_experience_modules` is pending, so its employee-experience permissions and grants are not yet present there.

## Files changed

- `apps/web/src/components/layout/Sidebar.tsx`
  - Added HR navigation entries after Reports:
    - Asset Management → `/assets`, `assets.manage`, `asset-management`
    - Employee Helpdesk → `/helpdesk`, `helpdesk.manage`, `employee-helpdesk`
    - Training & Development → `/training`, `training.manage`, `training-development`
- `apps/web/src/components/layout/AppShell.tsx`
  - Shows the existing chatbot for `employee` and `hr_manager` users only when `ai-reporting` is in `planModules`.
- `apps/api/src/ai/employee-ai.service.ts`
  - Allows only `employee` and `hr_manager` roles with `ai.chat` and organization context.
  - Keeps employee context self-scoped.
  - Adds HR Manager organization-scoped context for attendance, leave, payroll, documents, training, helpdesk, assets, and configured policies.
  - Uses existing authorized employee-experience management methods for organization training, helpdesk, and asset data.
- `apps/api/src/dev/seed-subscription-demos.ts`
  - Adds `ai.chat` to the HR Manager demo allowlist.
- `apps/api/src/dev/seed-demo-accounts.ts`
  - Adds `ai.chat` to the HR Manager demo allowlist.
- `apps/api/prisma/migrations/20261130170000_grant_hr_manager_ai_chat/migration.sql`
  - Prepared, not applied. Idempotently grants only `ai.chat` to organization-scoped `hr_manager` roles.
- This report.

## Authorization and entitlement behavior

The sidebar is only a presentation filter. Backend authorization remains authoritative:

- `SubscriptionAccessGuard` independently requires the Enterprise module entitlement for `/assets`, `/helpdesk`, `/training`, and `/ai/chat`.
- `PermissionsGuard` enforces `assets.manage`, `helpdesk.manage`, `training.manage`, or `ai.chat` at the controller boundary.
- Employee endpoints use `*.self`; management endpoints use `*.manage`.
- `EmployeeExperienceService` derives employee identity from the authenticated session and organization, and applies organization/ownership predicates.
- Platform permissions remain separate from organization roles.

Employees are not granted manager permissions. Professional plans remain denied by the subscription guard even if a URL is entered directly.

## AI behavior

The existing route remains `POST /ai/chat` with cookie credentials supplied by the shared frontend `apiFetch` helper. Provider configuration remains backend-only. If `AI_PROVIDER_URL`, `AI_PROVIDER_API_KEY`, or `AI_PROVIDER_MODEL` is missing, the service returns the existing honest `503 AI_PROVIDER_NOT_CONFIGURED` response; it does not fabricate answers.

Employee context is limited to the authenticated employee’s attendance, leave, payroll, documents, training, helpdesk, assets, and policy context. HR Manager context is constrained to the authenticated organization and excludes cross-tenant data. Sensitive document content and secrets are not sent to the provider.

## Verification

Passed:

```text
pnpm --filter @hrm/api typecheck
pnpm --filter @hrm/web typecheck
pnpm --filter @hrm/api exec jest src/employee-experience/employee-experience.service.spec.ts --runInBand
pnpm --filter @hrm/api exec jest src/ai/employee-ai.controller.spec.ts --runInBand
pnpm --filter @hrm/api exec jest src/auth/subscription-access.guard.spec.ts --runInBand
pnpm --filter @hrm/api exec jest src/auth/guards/jwt-auth.guard.spec.ts --runInBand
```

Results:

- API TypeScript: passed.
- Web TypeScript: passed.
- Employee-experience authorization: 4 tests passed.
- AI controller: passed.
- Subscription guard: 27 tests passed.
- JWT guard: passed.

## Database and migration status

Read-only status was run only against:

```text
127.0.0.1:15432/hrm_demo_subscriptions, schema public
```

Pending migrations reported:

```text
20261130110000_public_recruitment
20261130130000_employee_experience_modules
20261130150000_asset_return_condition
20261130170000_grant_hr_manager_ai_chat
```

No migration was applied. No reset, `db push`, table modification, migration-history edit, `hrm_dev` access, production access, or credential-file modification was performed.

## Remaining blockers

- Live Enterprise Demo verification is not claimed. The demo database still needs the pending migrations applied by a separately authorized operator.
- The API has previously been blocked by Prisma Client engine download/file-lock issues before startup; browser verification was therefore unavailable.
- After authorized migration application, start the isolated demo API using its guarded launcher on port `4001`, start the frontend on port `3000`, and verify Enterprise HR Manager and employee sessions separately.
