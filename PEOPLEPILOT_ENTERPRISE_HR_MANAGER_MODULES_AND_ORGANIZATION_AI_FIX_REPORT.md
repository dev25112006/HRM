# PeoplePilot Enterprise HR Manager Modules and Organization AI Fix Report

Date: 2026-11-30

## Root causes found

- HR Manager navigation entries were not part of the shared `mainNav`; they existed only in the employee-specific navigation.
- The AI widget was rendered only for `employee` users.
- `EmployeeAiService` rejected all non-employee roles.
- HR Manager seed allowlists omitted `ai.chat`.
- The isolated demo database is behind the code. The employee-experience migration that defines/grants module permissions and the prepared HR Manager AI grant migration are pending.

## Implemented changes

- Added HR Manager navigation entries directly after Reports:
  - `/assets` → `assets.manage`, `asset-management`
  - `/helpdesk` → `helpdesk.manage`, `employee-helpdesk`
  - `/training` → `training.manage`, `training-development`
- Kept existing sidebar filtering: role permissions and `planModules` both must allow the item.
- Enabled the existing floating AI widget for `employee` and `hr_manager` users only when `ai-reporting` is entitled.
- Allowed only organization-scoped employees and HR Managers with `ai.chat` to call the AI service.
- Added HR Manager `ai.chat` to both demo seed allowlists.
- Prepared idempotent migration `20261130170000_grant_hr_manager_ai_chat`; it grants only `ai.chat` to organization-scoped HR Manager roles and uses `ON CONFLICT DO NOTHING`.

## Organization-wide HR Manager AI behavior

HR Manager questions are resolved only inside the authenticated `orgId`:

- Employee IDs and unambiguous full names are resolved against active employee profiles in that organization.
- Targeted attendance, leave, payroll, documents, training, helpdesk, and asset queries are filtered to the resolved employee profile.
- Organization-wide summaries query only rows whose `organizationId` equals the authenticated organization.
- Payroll context requires `payroll.view`.
- Document context contains metadata/status only; file contents, Aadhaar values, passwords, tokens, and secrets are never included.
- Employee sessions continue using self-scoped service methods and cannot select another employee by request data.
- Missing AI provider configuration continues to produce the explicit provider-unavailable response; no fabricated answer is returned.

## Permissions and entitlement enforcement

Backend permissions remain authoritative:

- Employee self-service: `assets.self`, `helpdesk.self`, `training.self`.
- HR Manager management: `assets.manage`, `helpdesk.manage`, `training.manage`, plus `ai.chat` for AI.
- Enterprise module entitlement is independently enforced by `SubscriptionAccessGuard` for Assets, Helpdesk, Training, and AI.
- Professional plans remain denied even if URLs are entered manually.
- Platform permissions and organization roles remain separate.

## Files changed

- `apps/web/src/components/layout/Sidebar.tsx`
- `apps/web/src/components/layout/AppShell.tsx`
- `apps/api/src/ai/employee-ai.service.ts`
- `apps/api/src/dev/seed-subscription-demos.ts`
- `apps/api/src/dev/seed-demo-accounts.ts`
- `apps/api/prisma/migrations/20261130170000_grant_hr_manager_ai_chat/migration.sql`
- This report.

## Validation results

Passed:

```text
node scripts/prisma.cjs validate
pnpm --filter @hrm/api typecheck
pnpm --filter @hrm/web typecheck
pnpm --filter @hrm/api exec jest src/ai/employee-ai.controller.spec.ts src/employee-experience/employee-experience.service.spec.ts src/auth/subscription-access.guard.spec.ts src/auth/guards/jwt-auth.guard.spec.ts --runInBand
```

Results:

- Prisma schema validation passed.
- API and web TypeScript checks passed.
- 4 focused suites passed, 47 tests passed.

## Migration status and safety

Read-only status was run only against:

```text
127.0.0.1:15432/hrm_demo_subscriptions, schema public
```

Pending migrations:

```text
20261130110000_public_recruitment
20261130130000_employee_experience_modules
20261130150000_asset_return_condition
20261130170000_grant_hr_manager_ai_chat
```

No migration was applied. No reset, `db push`, manual migration-history edit, table deletion, `hrm_dev` access, production access, or credential modification occurred.

## Runtime verification and blockers

Static verification passed, but live browser/API verification is not claimed. The isolated demo database has not received the required pending migrations, and the API has previously been blocked before startup by Prisma Client engine download/file-lock issues.

After separate authorization and backup, apply migrations in chronological order against only the verified demo database, then start the guarded Enterprise Demo API on port `4001` and the frontend on port `3000`. Re-authenticate the HR Manager after migration application so `/auth/me` returns current role permissions, then verify navigation, all three routes, and targeted AI queries.
