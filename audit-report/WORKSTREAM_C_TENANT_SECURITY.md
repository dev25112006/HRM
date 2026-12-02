# Workstream C: Multi-Tenancy and Authorization

Date: 2026-11-19  
Status: **Code fix and unit verification complete; database-backed two-tenant verification BLOCKED.** No production access, migrations, seeds, or database writes were performed.

## Confirmed finding and fix

### Stale authorization grants within a live session — confirmed

`JwtAuthGuard` previously verified that the user, session, and organization membership were still active, but then placed the unmodified JWT payload on the request. `PermissionsGuard` and several `RolesGuard` endpoints authorize from that payload. If an organization role's permissions were removed, the role changed, or a platform role changed while an access token remained valid (up to 15 minutes), the old authorization claims could remain effective until expiry. Membership deactivation already invalidated the token, but a grants-only change did not.

The guard now reloads the active tenant membership's role key and permission keys on each authenticated organization request, and replaces the request payload claims before downstream guards run. It rejects a membership whose role scope is not `ORGANIZATION`. For platform sessions it likewise replaces the role/permission claims from the current database platform role; missing or non-platform roles remain rejected. The refresh-token session remains bound to its stored organization; no organization-switch endpoint was found in the reviewed auth routes.

Regression coverage uses a token carrying stale Organization Admin permissions and verifies the request receives the current Employee grants. A second regression verifies a changed platform role replaces the stale token role. This protects downstream role and permission checks without changing endpoint paths or response contracts.

## Architecture and coverage inspected

Prisma tenant structure reviewed includes `OrganizationMembership`'s unique `(userId, organizationId)` constraint and composite role relation `(roleId, organizationId)`, organization-scoped `Role`, tenant-owned core models, and `Session.organizationId`. Global guard order is Origin, JWT/session, tenant context, permission, then subscription entitlement. `TenantGuard` rejects missing organization context outside explicit platform, public, health, and subscription cases. `PlatformGuard` rechecks active platform role scope and permissions from the database for the newer platform API; legacy role-guarded platform controllers now also receive refreshed role claims from the JWT guard.

| Area / endpoint groups reviewed | API authorization and tenant-scope path reviewed |
| --- | --- |
| Employees: `/employees`, stats, departments/branches/designations, `/:id`, create/update/status, CSV import, `/me` | Controller permissions on management routes; employee service scopes by actor organization; self-service resolves authenticated user. CSV import is permission-gated and size-limited. |
| Attendance: records, summary, shifts/assignments, employee history, check-in/out, update, evidence download | Controller permissions plus service organization scope; evidence lookup is actor/record scoped. |
| Leave: types, balances, applications, approvals, cancel/adjust | Controller permissions and service organization filters; employee self access is actor scoped. |
| Payroll: salary structures/components/assignments, periods, calculations/workflow, period records/summary, `/my/records`, `records/:id` | Controller permissions for management; service applies actor organization and employee ownership conditions to individual record access. |
| Recruitment: dashboard, openings, candidates, applications/stages, interviews/feedback, offers/linking | Controller permissions and tenant-scoped service lookups/mutations. |
| Documents: self, types, employee metadata, uploads, history, files, reviews, requirements/reports | Controller and service authorization; raw SQL paths sampled include organization predicates and joins; file reads flow through authorization/storage service. |
| Vendors: CRUD/status, stats, list, CSV export | Service-level role/permission validation and shared organization-scoped filters; controller passes only authenticated actor. |
| Reports: overview, personal, workforce, attendance, leave, payroll, recruitment, documents, vendors, export | Service revalidates active membership and the relevant permission for each section; personal report uses self scope. `/reports/platform` uses PlatformGuard + platform permission. |
| Organization settings and roles: `/settings/organization*`, roles/permissions, role permission update | Service resolves active membership from JWT organization and user; role manager required for role APIs; role update selects a role in the same organization and refuses built-in/platform permissions. Field-level settings permissions are checked in service. |
| Subscription and billing: `/subscriptions/*`, commerce checkout/workspaces | Subscription routes use role and permission metadata and organization ID from actor for tenant endpoints; platform list/get/update paths require Platform Admin. Checkout uses order access token/idempotency and payment verification. |
| Platform Admin: `/platform/*`, platform organizations/users/roles/invitations/plans/subscriptions/audit | New platform controller uses PlatformGuard with DB-loaded permissions; legacy platform controllers use role guard and now receive current DB role claims. Platform cross-tenant access is intentional and separately gated. |
| User and role management: platform users, invitations, organization role settings, personal sessions | User/session operations bind to authenticated user; organization role changes bind to authenticated organization. Platform user administration uses platform permission checks. |

Most controller methods have explicit permission decorators; Vendors, Reports, and Settings intentionally perform some authorization inside their service methods. The review checked those paths rather than treating missing decorators alone as a bypass. This is static inspection plus unit coverage, not proof of every database predicate.

## Prepared disposable two-tenant verification matrix

Use only a new, dedicated disposable PostgreSQL database with a test-only URL and separately approved setup. Never point this matrix at `hrm_dev` or production. Seed two organizations and sentinel records with IDs unique to each organization. For organization A, create Organization Admin, HR Manager, custom Manager, and Employee memberships; repeat corresponding identities in organization B. Create a Platform Admin with a least-privilege platform role. Record IDs in a test-run manifest and cleanup only those fixture IDs.

| Test operation | A Org Admin | A HR Manager | A Manager | A Employee | B roles against A IDs | Platform Admin |
| --- | --- | --- | --- | --- | --- | --- |
| List/search employees, attendance, leave, recruitment, documents, vendors, reports | Only A; A admin permissions | Only A sections explicitly granted | Only A and granted scope | Self-only where self-service exists; management lists denied | No reads or writes | No ordinary workspace access unless explicitly assigned a tenant membership |
| Detail, update, delete/status by foreign ID | A records allowed by permission | A records allowed by permission | A records allowed by granted permission/team policy | Own record only; foreign employee record denied | Foreign ID must return not found/forbidden without mutation | Platform APIs only; tenant APIs require valid tenant context |
| Bulk import, bulk or nested actions, exports and CSV | A rows only | A rows allowed by permission | A rows allowed by permission | Denied except explicit self-service | No A rows in result or side effects | Platform exports only through separately permitted platform endpoints |
| Attendance evidence and document file download | A file only by permission | A file only by permission | A file only by permission | Own file only if policy allows | No bytes or metadata disclosed | Platform document overview only; no tenant file access by default |
| Payroll salary/period/record/payslip | A only by payroll permissions | A only by payroll permissions | A only if explicit payroll grant | Own payroll record only | No A records | Platform subscription/user operations do not imply payroll access |
| Organization settings, role listing/permission update | A settings; only A custom role; cannot edit built-ins/platform grants | Fields/role management only with explicit grant | Only with role-management grant | Denied | Cannot read or alter A roles/settings | Platform settings separately; organization-scoped role API denied without membership |
| Subscription history/payment/checkout | A subscription and billing grant | A only if granted | Denied unless granted | Denied | Cannot observe or mutate A billing | Platform subscription endpoints only with platform permission |
| Organization/user/role administration | No cross-tenant user/admin access | Denied unless a specific tenant invitation flow permits it | Denied | Denied | Denied | Allowed only through relevant platform permissions |
| Role/membership revoked or changed mid-session | Next request uses refreshed grants or rejects inactive membership | Same | Same | Same | Inactive membership cannot continue | Changed/removed platform role takes effect on next request |

For every denied mutation, assert the sentinel row and audit state are unchanged. Include cross-tenant IDs in query/body filters and nested parent-child IDs, and verify neither response payloads nor exports/files contain the other tenant's sentinel. Add role-specific custom permission combinations so Manager is tested by grant rather than assuming a built-in role key.

## Database verification status: BLOCKED

The repository `.env` is configured for the local database name `hrm_dev`. The existing `apps/api/test/e2e.setup.ts` explicitly permits only local `hrm_dev`; the E2E test also requires `HRM_E2E_BACKUP_PATH`, `HRM_E2E_BACKUP_SHA256`, and `HRM_E2E_MANIFEST_PATH`, none of which are configured. The existing E2E suite already covers a partial A/B matrix for employees, attendance, leave, recruitment, and payroll, but does not cover vendors, document files/reviews, reports/exports, settings/role management, subscriptions, all Manager boundaries, or mid-session grants changes.

The database-backed matrix was **not run**. No connection was made to `hrm_dev`, no migration or seed was run, and no database-backed pass is claimed. To unblock: provide a dedicated disposable test database URL using an unmistakably test-only database name, and adapt the E2E preflight to accept only that explicit test database while retaining backup/manifest checks. Then expand fixtures and tests to the matrix above. Do not weaken the current preflight to permit `hrm_dev`.

## Commands and results

Executed from the repository root:

| Command | Exit code/result |
| --- | --- |
| `pnpm --filter @hrm/api test -- --runInBand src/auth/guards/jwt-auth.guard.spec.ts src/auth/tenant.guard.spec.ts src/auth/guards/permissions.guard.spec.ts src/employees/employees.service.spec.ts src/attendance/attendance.service.spec.ts src/leave/leave.service.spec.ts src/payroll/payroll.service.spec.ts src/recruitment/recruitment.service.spec.ts src/documents/documents.service.spec.ts src/vendors/vendors.service.spec.ts src/reports/reports.service.spec.ts src/settings/settings.service.spec.ts src/platform/platform.service.spec.ts` | Exit 0 — 11 suites, 188 tests passed. Jest selected the 11 matching spec files present in the repository. |
| `pnpm --filter @hrm/api typecheck` | Exit 0. |
| Database-backed E2E | **Not run / BLOCKED** by unsafe `hrm_dev` target and missing isolated disposable DB/backup/manifest configuration. |

## Files changed in this pass

- `apps/api/src/auth/guards/jwt-auth.guard.ts` — refresh active tenant and platform role grants from database state on each request; validate tenant role scope.
- `apps/api/src/auth/guards/jwt-auth.guard.spec.ts` — regression tests for stale tenant permissions and platform roles.
- `audit-report/WORKSTREAM_C_TENANT_SECURITY.md` — findings, endpoint coverage, prepared matrix, tests and blockers.

## Remaining unverified areas

- Real PostgreSQL two-tenant IDOR behavior across all listed modules and roles.
- Manager team-scoped rules; the current data model/tests need a concrete custom Manager permission fixture before expected row scope can be asserted.
- Bulk/import/export and file byte isolation under two real organizations.
- Organization switching is not exposed as an auth route in the inspected controller; multi-membership selection and switching behavior should be confirmed as a product flow before adding one.
- Platform/tenant boundary negative integration cases and live session role-revocation behavior against PostgreSQL.
