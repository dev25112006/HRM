# Enterprise HR Manager Modules and AI Eligibility Fix Report

Date: 2026-12-01

## Status

**BLOCKED BY DATABASE MIGRATIONS**

The application-side authorization and routing changes are prepared and type-safe. The local demo database still lacks the employee-experience schema and permission rows because the required Prisma migrations remain unapplied. No migration or database write was performed in this task.

## Root cause

The employee module routes and HR navigation configuration exist in the worktree, but the demo database does not yet contain the employee-experience tables or their permission catalogue rows. Read-only inspection previously confirmed that `assets.manage`, `helpdesk.manage`, and `training.manage` are absent, and that the employee-experience tables are absent. The prerequisite migration is pending:

- `20261130130000_employee_experience_modules`

Consequently, Enterprise entitlement alone cannot make the modules usable: the frontend/backend permission checks correctly require the corresponding organization role permissions, while the database has not yet received them.

AI access had a second eligibility gap. The UI only rendered the assistant for employees and HR managers, and the service rejected organization administrators. HR-manager grants are prepared in `20261130170000_grant_hr_manager_ai_chat`, while organization-admin grants are prepared in the new idempotent migration `20261201090000_grant_org_admin_ai_chat`. Both remain unapplied.

## Changes made

- `apps/web/src/components/layout/AppShell.tsx`
  - Allows the assistant UI for `employee`, `hr_manager`, and `org_admin` only when the `ai-reporting` module is present.
  - Keeps route permission and module entitlement checks in place for `/ai/chat`, `/assets`, `/helpdesk`, and `/training`.
  - Keeps the Enterprise-feature denial state and upgrade path.
- `apps/api/src/ai/employee-ai.service.ts`
  - Allows only `employee`, `hr_manager`, and `org_admin` users with an organization and the explicit `ai.chat` permission.
  - Treats HR managers and organization administrators as organization-scoped managers for authorized organization queries.
  - Preserves the authenticated user and organization context; no employee or organization identifier supplied by the client is trusted for tenant selection.
  - Restored the typed Prisma raw-query helper required by the manager context implementation.
- `apps/api/prisma/migrations/20261201090000_grant_org_admin_ai_chat/migration.sql`
  - Prepared, but did not apply, an idempotent grant of the existing `ai.chat` permission to the existing organization-scoped `org_admin` role.

Existing module navigation and route guards remain unchanged in principle: HR managers use the manage permissions and employees use the self-service permissions. Enterprise module entitlement is checked separately from RBAC.

## Eligibility and security matrix

| Role | AI eligibility | Module access | Boundary |
|---|---|---|---|
| `employee` | `ai.chat` + Enterprise `ai-reporting` | `assets.self`, `helpdesk.self`, `training.self` | Own employee records only |
| `hr_manager` | `ai.chat` + Enterprise `ai-reporting` | `assets.manage`, `helpdesk.manage`, `training.manage` | Same organization; manager permissions still apply |
| `org_admin` | `ai.chat` + Enterprise `ai-reporting` | Existing organization-admin permissions and module entitlement | Same organization; no cross-tenant access |
| Other roles | Denied | Existing guards apply | No AI access |

The service derives the employee profile and organization from the verified JWT/session. Manager queries explicitly constrain records by the authenticated organization ID. Payroll and other sensitive categories retain their explicit permission checks. Provider-unavailable behavior remains an explicit backend response; fabricated HR records are not introduced.

## Validation performed

- Backend TypeScript check: **passed** (`pnpm --filter @hrm/api typecheck`).
- Frontend TypeScript check: **passed** (`pnpm --filter @hrm/web typecheck`).
- Focused API tests: **passed**, 2 suites and 7 tests (`employee-ai.controller.spec.ts`, `employee-experience.service.spec.ts`). The requested subscription guard path was included in the command but no matching third suite was discovered by Jest.
- Prisma schema validation: **not completed in this environment**. The installed Prisma CLI attempted to download the Windows schema engine and was blocked by the environment's network/proxy (`ECONNREFUSED 127.0.0.1:9`). This is an execution-environment limitation, not a reported schema-validation error.
- Live API/browser verification: **not claimed**. The database prerequisites are not installed and no live authenticated HR-manager test was performed in this task.

## Migration dependency review

The relevant chronological local migrations are:

1. `20261130110000_public_recruitment`
2. `20261130130000_employee_experience_modules`
3. `20261130150000_asset_return_condition`
4. `20261130170000_grant_hr_manager_ai_chat`
5. `20261201090000_grant_org_admin_ai_chat` (prepared in this task)

The employee-experience migration must precede the asset return-condition migration because the latter alters employee asset tables introduced by the former. The HR-manager and organization-admin migrations depend on the existing `Permission` and organization-scoped `Role` catalogue and are idempotent. They must not be applied before the base permission catalogue is created by the employee-experience migration.

The last verified read-only migration ledger showed 28 finished migrations and four pending migrations before the new organization-admin grant was prepared. After preparation, the local filesystem contains 33 migration directories; the database ledger was not modified. No partially applied or rolled-back rows were observed in the earlier read-only ledger inspection.

## Database safety verification

The only permitted target is:

- Host: `127.0.0.1`
- Port: `15432`
- Database: `hrm_demo_subscriptions`
- Schema: `public`

The prior guarded inspection confirmed that target. No connection to `hrm_dev` or production was made for this task. No reset, `db push`, migration deployment, table drop, truncate, volume deletion, environment-file credential change, or manual migration-history edit was performed.

Before any separately authorized migration application, create a recoverable schema/data backup of this exact target, for example:

```powershell
New-Item -ItemType Directory -Force .\artifacts | Out-Null
pg_dump --host 127.0.0.1 --port 15432 --dbname hrm_demo_subscriptions --schema public --format custom --file .\artifacts\hrm_demo_subscriptions-pre-employee-modules.dump
```

The backup command is documented only; it was not run here.

## Remaining blockers

1. Apply the pending migrations only after an explicit database-change authorization and successful backup verification.
2. Restore Prisma engine availability, then run Prisma validation/status checks.
3. After migration, run the guarded Enterprise Demo 2 API and perform authenticated tests for HR-manager module access, employee self-service boundaries, `org_admin` AI access, unauthorized access, and Professional-plan denial.

## Exact next commands after separate authorization

Run from the repository root, after confirming the backup artifact and exact target:

```powershell
$line = Get-Content .\apps\api\.env.demo-subscriptions.local | Where-Object { $_ -match '^DATABASE_URL=' } | Select-Object -First 1
$url = $line.Substring('DATABASE_URL='.Length).Trim().Trim('"')
$target = $url -replace 'localhost:15432/hrm_demo_subscriptions','127.0.0.1:15432/hrm_demo_subscriptions'
if ($target -notmatch '^postgres(?:ql)?://[^/]+@127\.0\.0\.1:15432/hrm_demo_subscriptions(?:\?.*)?$') { throw 'Refusing unverified database target' }
$env:DATABASE_URL = $target
pnpm --dir .\apps\api exec prisma migrate status
pnpm --dir .\apps\api exec prisma migrate deploy
pnpm --dir .\apps\api exec prisma migrate status
```

The deploy command is intentionally not executed by this report task.
