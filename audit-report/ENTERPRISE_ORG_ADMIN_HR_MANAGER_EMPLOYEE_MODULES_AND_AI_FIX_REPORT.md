# Enterprise Organization Roles: Modules and AI Authorization Fix

Date: 2026-12-01

## Final status

**BLOCKED BY DATABASE MIGRATIONS**

The code-level authorization, route, navigation, tenant-scope, and AI eligibility fixes are prepared and pass static/type-focused verification. Full functionality cannot be claimed because the isolated demo database still lacks the employee-experience tables and permission rows, and migrations were explicitly not applied.

## Root causes

1. The three module links were already present for employees and as manager navigation entries, but manager visibility depended on `assets.manage`, `helpdesk.manage`, and `training.manage` being present in the authenticated permission payload. The demo database had not received `20261130130000_employee_experience_modules`, so those permission catalogue rows and role grants were absent.
2. The frontend route guard incorrectly exempted `org_admin` from permission checks. That made direct URL behavior inconsistent with sidebar visibility. The guard now requires the mapped permission for every role, including `org_admin`.
3. The AI widget originally rendered only for employees and HR managers. The backend service also excluded organization administrators, while the controller and permission guard correctly required `ai.chat`. HR-manager AI grants were pending in `20261130170000_grant_hr_manager_ai_chat`; organization-admin AI grants were not previously prepared. The new grant migration addresses that gap without granting platform permissions.

## Changes made

- `apps/web/src/components/layout/AppShell.tsx`
  - Keeps `/assets`, `/helpdesk`, `/training`, and `/ai/chat` route permission and Enterprise module checks.
  - Removes the `org_admin` permission-check exemption so direct URLs cannot bypass RBAC.
  - Renders the chatbot for `employee`, `hr_manager`, and `org_admin` only when `ai-reporting` is entitled.
- `apps/web/src/components/layout/Sidebar.tsx`
  - Uses the existing permission-gated manager links and self-service employee links for the three modules.
  - Enterprise module entitlement remains independently enforced.
- `apps/web/src/components/employee/EnterpriseEmployeeChatbot.tsx`
  - Uses the required compact layout and short welcome message.
  - Provides self-service quick actions for employees and organization-level quick actions for HR managers and organization admins.
  - Preserves credentials, error handling, retry, provider-unavailable messaging, and confirmation flows.
- `apps/api/src/ai/employee-ai.service.ts`
  - Allows only authenticated organization users with role `employee`, `hr_manager`, or `org_admin` and explicit `ai.chat` permission.
  - Keeps employee identity derived from the verified session.
  - Uses organization-scoped manager queries and retains payroll/document permission checks.
- `apps/api/prisma/migrations/20261201090000_grant_org_admin_ai_chat/migration.sql`
  - New idempotent, organization-scoped grant of `ai.chat` to `org_admin` roles.
  - Not applied.
- Existing `20261130130000_employee_experience_modules` grants module self/manage permissions to the intended organization roles; existing `20261130170000_grant_hr_manager_ai_chat` grants AI access to HR managers. Both remain pending in the demo database.

## Access model

| Role | Modules | AI data scope |
|---|---|---|
| Organization admin | Manage permissions: `assets.manage`, `helpdesk.manage`, `training.manage` | Organization-wide authorized HR data; payroll only with `payroll.view` |
| HR manager | Same manage permissions, without billing/platform permissions | Organization-wide authorized HR data; payroll/documents remain permission-gated |
| Employee | `assets.self`, `helpdesk.self`, `training.self` | Own employee records only |

All roles also require active organization membership, Enterprise module entitlement, and the relevant explicit permission. Platform-admin permissions remain separate.

## Backend and tenant-scope review

The employee-experience controllers use explicit permission decorators. Service queries derive `organizationId` from the verified JWT/session, resolve employee profiles from the authenticated user, and apply organization filters in SQL. Manager assignee, asset, ticket, training, and enrollment lookups are constrained to the authenticated organization. Employee ticket, asset, request, training, attachment, and AI paths resolve the current employee profile rather than trusting browser-supplied employee IDs.

The AI endpoint remains `POST /ai/chat`, protected by authentication, `ai.chat`, Enterprise entitlement, rate limiting, confirmation tokens for write actions, and tenant-scoped retrieval. No duplicate controller or endpoint was added.

## Migration dependencies and safety

The worktree currently contains 33 migration directories. Relevant chronological migrations are:

1. `20261130110000_public_recruitment`
2. `20261130130000_employee_experience_modules`
3. `20261130150000_asset_return_condition`
4. `20261130170000_grant_hr_manager_ai_chat`
5. `20261201090000_grant_org_admin_ai_chat`

The employee-experience migration must precede the asset return-condition migration. The AI grant migrations depend on the permission and organization-role records created or made available by the earlier migration. The new organization-admin migration is idempotent and does not alter platform roles.

The only permitted database target is `127.0.0.1:15432/hrm_demo_subscriptions`, schema `public`. No migration was applied, no `_prisma_migrations` row was edited, and no reset, `db push`, drop, truncate, volume deletion, `hrm_dev` access, production access, or environment-secret change was performed.

The prior read-only audit recorded 28 applied and four pending migrations before the new local migration was prepared. The database was not changed afterward. Full current status could not be rerun because the installed Prisma CLI attempted to download its Windows schema engine and the environment blocked that request (`ECONNREFUSED 127.0.0.1:9`).

## Verification results

- Backend TypeScript: **passed** — `pnpm --filter @hrm/api typecheck`.
- Frontend TypeScript: **passed** — `pnpm --filter @hrm/web typecheck`.
- Focused API tests: **passed** — 3 suites, 34 tests (`employee-ai.controller.spec.ts`, `employee-experience.service.spec.ts`, `auth/subscription-access.guard.spec.ts`).
- `git diff --check`: **passed**; only existing line-ending warnings were reported.
- Prisma validation: **blocked by unavailable schema-engine download**, not by a reported schema error.
- Live browser/API role tests: **not claimed** because the required migrations remain unapplied.

## Remaining blockers

1. Restore Prisma schema-engine availability and run read-only validation/status.
2. After an explicit authorization and backup, apply the five pending migrations in chronological order only to the guarded demo database.
3. Run authenticated Enterprise Demo Organization 2 tests for all three roles, including direct URLs, cross-tenant IDs, forged employee IDs, unauthorized operations, payroll/document restrictions, and provider-unavailable AI behavior.

The application is therefore not marked COMPLETE merely because navigation and static checks pass.
