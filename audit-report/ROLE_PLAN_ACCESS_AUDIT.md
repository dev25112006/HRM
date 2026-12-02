# Role and Subscription Access Audit

**Project:** `C:\Users\akash\HRM-main-worktree`  
**Audit date:** 2026-11-28  
**Scope:** Platform Admin, Organization Admin, HR Manager, Employee; requested Personal and Professional plans.  
**Method:** Static source/configuration review plus read-only inspection of the local `hrm_dev` PostgreSQL database. Production database and provider configuration were not queried. No application code, database records, migrations, or environment files were changed for this audit. No tests were run.

## Executive finding

The requested plan pair does not exist in the audited project state. There is no `personal` plan key or “Personal Plan” definition in the application source, migrations, or local catalog. The local catalog contains only inactive `starter`, `growth`, and `enterprise` plan rows, each with `{}` entitlements and no prices. The local database contains no tenant subscriptions. The application’s customer-facing catalog and subscription APIs instead allow only `professional` and `enterprise`.

“Professional” has a demo fixture definition in source, but not a live plan definition in the inspected database. Therefore its fixture details below are code evidence, not an assertion about an active tenant or production offer. The Personal × role and Professional × role access outcomes cannot be established as live plan combinations from this workspace’s current catalog.

The current local no-subscription behavior is significant: the API subscription guard explicitly allows a tenant with no subscription row, and `/auth/me` returns `planModules: null`; the web sidebar treats null modules as unrestricted. Thus local access is determined by role permissions rather than a Personal or Professional plan. That compatibility behavior must be resolved before plan enforcement can be relied on for all tenants.

## Actual plan and entitlement state

### Local database snapshot

Read-only query of `SubscriptionPlan`, `PlanPrice`, and `TenantSubscription` in `localhost:15432/hrm_dev` returned:

| Catalog key | Name | Active | Entitlements | Prices | Tenant subscriptions |
|---|---|---:|---|---:|---:|
| `starter` | Starter | No | `{}` | 0 | 0 |
| `growth` | Growth | No | `{}` | 0 | 0 |
| `enterprise` | Enterprise | No | `{}` | 0 | 0 |

No `personal` or `professional` row was present. Since all plans are inactive, have no configured entitlement limits/modules, and have no prices, none is sellable from this local catalog.

This is a local development snapshot only. It does not establish the production catalog state.

### Source definitions and conflicting fixtures

- `apps/api/src/platform/platform.service.ts`, `apps/api/src/commerce/commerce.service.ts`, `apps/api/src/platform/subscriptions.service.ts`, and the platform plan UI accept `professional` and `enterprise` as the customer plan keys. There is no Personal plan key.
- Migration `apps/api/prisma/migrations/20261117170000_subscription_billing_flow/migration.sql` seeds inactive `starter`, `growth`, and `enterprise` records with empty entitlement objects. This does not match the current plan-management code’s `professional`/`enterprise` allowlist.
- `apps/api/src/dev/seed-subscription-demos.ts` contains an explicitly demo-oriented fixture:

| Fixture | Registered-user cap | Modules | Other fixture values |
|---|---:|---|---|
| Professional | 10 | `dashboard`, `employees`, `attendance`, `leave`, `recruitment`, `payroll`, `reports`, `settings` | `maxUsers: 10`; monthly base `139900` minor INR and `4500` minor INR per user; location not required |
| Enterprise | 50 | Professional modules plus `vendors`, `documents`, `ai-reporting`, `advanced-analytics` | `maxUsers: 50`; monthly base `279900` minor INR and `5900` minor INR per user; location required |

The demo seeder refuses to overwrite mismatched plan data and is gated for local development; these figures are not present in the inspected catalog. Other development fixture code (`seed-super-admin-data.ts`) creates fictional `demo-starter`, `demo-growth`, and `demo-scale` plans with unrelated limits. These are not the customer plans accepted by the current commerce API.

The enforced module catalog is in `apps/api/src/platform/plan-configuration.ts`: `dashboard`, `employees`, `attendance`, `leave`, `recruitment`, `payroll`, `vendors`, `reports`, `advanced-analytics`, `ai-reporting`, `documents`, and `settings`. `maxUsers`, legacy limit aliases, `maxStorageMb`, `perUserMonthlyFeeMinor`, `modules`, and `attendanceLocationRequired` are accepted entitlement keys.

## Eight-combination access matrix

The plan column describes requested plans as they actually exist in this workspace, not assumed commercial definitions. “Current local fallback” describes behavior for an organization with no subscription row, which is the state found in the inspected database.

| Role | Personal Plan | Professional Plan |
|---|---|---|
| **Platform Admin** | **Not applicable / undefined.** Platform sessions have no organization ID and are not governed by tenant subscription entitlements. Platform APIs use platform-role/permission checks. | **Not applicable / undefined.** Same platform-level access; no tenant plan should limit platform administration or platform reports. |
| **Organization Admin** | **Undefined; unavailable as a catalog assignment.** Current local fallback has no module restriction; role grants provide organization administration and all non-platform permissions. | **No live plan row.** Demo fixture would allow the eight Professional modules listed above, subject to role/API checks. In current local fallback, no subscription means module checks are bypassed. |
| **HR Manager** | **Undefined; unavailable as a catalog assignment.** Current local fallback has no module restriction; HR role permissions still limit administration and data scope. | **No live plan row.** Demo fixture would allow the eight Professional modules, but role grants remain narrower than Organization Admin (notably payroll approve/finalize and offer management). Current local fallback bypasses plan module checks. |
| **Employee** | **Undefined; unavailable as a catalog assignment.** Current local fallback has no module restriction; service-level self-scope and role permissions still apply. | **No live plan row.** Demo fixture includes modules that make employee self-service pages eligible, but does not grant management permissions. Current local fallback bypasses plan module checks. |

No “Personal Plan” modules, limits, or role outcomes can be filled in accurately because no such plan is defined. The matrix also cannot establish active plan behavior because no local tenant subscription exists.

### Role permissions observed in local catalog

The actual local role-permission rows were read from the database. Summary:

- **Platform Admin:** platform tenant view/manage, plan management, user view/manage, and platform document view. This role has no organization role permission set and is independent of an organization subscription.
- **Organization Admin:** broad organization permissions including employee, attendance, leave, payroll, recruitment, reports, vendors, documents, settings/roles, and subscription billing. Its permissions do not include platform-prefixed grants.
- **HR Manager:** broad HR operations permissions, including employee, attendance, leave, reports, vendors, documents, payroll view/manage/calculate/review, and recruitment operations. It does **not** have `payroll.approve`, `payroll.finalize`, `recruitment.manage.offers`, or `subscriptions.view` in the inspected local role row.
- **Employee:** `employees.view`, attendance self-service/view, `leave.view`, `leave.request`, and `documents.self`. It has no payroll, recruitment, vendors, reports overview, or organization management permission. Personal payroll/report endpoints use explicit employee scoping rather than a management permission.

Role grants and plan entitlements are separate gates. A module being included in a plan does not grant a role permission, and a role permission does not by itself include a module in a paid plan.

## Module visibility and enforcement

The employee navigation is intentionally different from the management navigation. Employee links are gated by plan modules but generally not by permission strings; corresponding APIs must therefore enforce self-only access. The management sidebar filters most entries by both a specific permission and a plan module. `AppShell` adds route-level denial for `/reports`, `/vendors`, `/documents`, and `/ai-assistant`; the API guard remains authoritative for all mapped module prefixes.

If the **Professional demo fixture** were applied to an active tenant, the plan would include Dashboard, Employee Management, Attendance, Leave, Recruitment, Payroll, Reports, and Settings. It would exclude Vendors, Documents, AI Reporting, and Advanced Analytics. Role-specific access within those modules is:

| Role | Available within Professional fixture modules | Role-limited / unavailable capabilities |
|---|---|---|
| Platform Admin | Platform tenant, subscription, user, plan, and aggregate platform-report endpoints according to platform permissions | Tenant plan modules do not apply |
| Organization Admin | Organization-wide features for the included modules; role grants are broad | Vendors, Documents, AI Reporting, and Advanced Analytics excluded by plan; plan entitlement guard blocks those routes when a subscription exists |
| HR Manager | Included HR modules where its granular permission exists; demo HR role has workforce/attendance/leave/payroll/recruitment/reports/settings-related permissions | Payroll approve/finalize and recruitment offer management absent from observed HR grants; no vendor/doc/AI/advanced analytics module in fixture |
| Employee | Employee self-service attendance, leave request/view, personal payroll, own reports, profile, and documents only if Documents is entitled | No org-wide workforce, payroll management, recruitment, vendor, document-review, or administrative capabilities |

For the **Personal plan**, all module availability is unknown because there is no definition. In the current local no-subscription state, the guard does not apply either module set; permissions and service-level role checks determine access.

## Authorization trace and findings

### Subscription and lifecycle guards

`apps/api/src/app.module.ts` registers global `JwtAuthGuard`, `TenantGuard`, `PermissionsGuard`, and `SubscriptionAccessGuard`.

- `TenantGuard` requires an organization context for tenant routes and exempts `/platform` and the separately protected platform report endpoint.
- `SubscriptionAccessGuard` loads the tenant subscription by the authenticated `orgId`; it enforces lifecycle status and maps route prefixes to plan modules. Report subroutes additionally require `advanced-analytics`, `documents`, or `vendors` where appropriate. Exports are checked by section.
- A tenant with **no subscription row is allowed** with a comment preserving legacy access. A missing or malformed module array also does not deny module access. This means subscription enforcement is permissive in precisely the no-row/malformed-entitlement cases.
- `/auth/me` returns `planModules: null` if there is no valid module array, and the web sidebar’s `entitled()` function treats null as entitlement to every module. UI and API therefore both fail open for unassigned tenants.
- Lifecycle state blocks expired/cancelled/paused subscriptions and permits the configured payment grace period. Current source tests cover these branches, but tests were not run for this audit.

### Role and endpoint behavior

- **Platform Admin:** `PlatformGuard` reloads platform role grants from the database for protected platform endpoints. Platform sessions have `orgId: null`, so the tenant subscription guard returns before reading an organization plan. `/reports/platform` requires `platform.tenants.view` and produces aggregate platform data. This correctly separates platform access from customer subscription access.
- **Organization Admin:** sidebar/API access generally follows broad organization permissions. Service checks also recognize `org_admin` in some modules. Organization-scoped IDs and the authenticated organization are used for tenant reads/writes.
- **HR Manager:** access is granular. API guards require exact permissions; the reports service only returns report sections allowed by each section permission. The HR role’s lack of `payroll.approve`, `payroll.finalize`, and `recruitment.manage.offers` matches the UI hiding those controls, so those operations fail closed at the API.
- **Employee:** `EmployeesService.findAll` and `getStats` narrow employee data to the authenticated user. Attendance listing resolves the requested employee and denies non-self access without `attendance.manage`. Leave balances/applications similarly resolve the caller’s own profile without manager grants. Payroll self endpoints select the caller’s employee profile; an ID-based payroll record endpoint checks owner or `payroll.view` and only releases self payslips after finalization. Reports deny employees at organization overview/management sections while retaining the existing personal report endpoint.
- **Vendors:** controller methods do not use `@Permissions` metadata, but `VendorsService` reloads the active membership role and checks `vendors.view`/`vendors.manage` before queries and writes. Queries are bound to `actor.orgId`. This is a nonstandard controller pattern, but it is not an observed permission bypass.
- **Reports:** section permissions are checked inside `ReportsService`; queries use the membership organization ID rather than a caller-supplied organization ID. Platform reports use a distinct platform guard. Export requests route through the same section authorization logic. Subscription gating further checks the relevant plan modules.
- **Personal settings and self-service APIs** omit some decorator metadata intentionally; their services bind data to user/session identity. Organization settings use service-level membership and role permission checks. The web settings page selects organization settings for HR, while the service returns only fields tied to permissions.

### Feature-specific observations

- **Attendance:** module gated at the API. Employee check-in/out/view permission is self-scoped by service methods; management reads/writes need attendance permissions. Enterprise demo sets `attendanceLocationRequired: true`; Professional demo sets false. That flag is enforced by attendance logic, not by module membership.
- **Leave:** module gated at the API. Employee request/view routes are own-profile scoped; management/approval requires separate permissions. HR has approval and balance/type permissions in the observed role.
- **Payroll:** module gated at the API. Payroll management routes use `payroll.*` permissions; the self endpoints are owner-scoped. HR lacks approval/finalization. Role permissions do not make Payroll available if the subscription excludes it.
- **Recruitment:** module gated and controller endpoints use granular view/manage permissions. HR lacks `recruitment.manage.offers` in the observed role, so offer writes should be denied. Employee role has no recruitment grant.
- **Vendors:** module gated globally and service enforces `vendors.*`; admin/HR get grants in the inspected role. Professional fixture excludes the module; Enterprise fixture includes it.
- **Reports and exports:** Report routes are module gated. Overview has the additional advanced-analytics requirement; document/vendor report tabs need those corresponding modules. Export authorization follows its selected section. Employees retain personal reports only.
- **Employee limits/seats:** implemented value is `maxUsers` (with legacy aliases `maxEmployees` and `employeeLimit`). `countBillableUsers` counts non-deleted organization memberships, including admins and managers, and does not filter `OrganizationMembership.isActive`. Invitation and employee creation flows enforce the projected user-seat count. UI labels and response fields also call this an employee count/employee limit. A deactivated membership can continue consuming a seat, and an advertised “employee” cap is actually a registered-user cap.
- **Storage:** `maxStorageMb` is accepted and displayed in plan UI/checkout but no storage-usage enforcement was found in API source. Treat it as informational only until enforced or removed from sales UI.

### Tenant isolation

The reviewed tenant-facing services generally derive `organizationId` from the authenticated JWT/membership and include it in database filters. Reports tests in source explicitly cover ignoring a foreign `organizationId` query filter, and the reports implementation uses active membership context. Payroll record access, employee records, attendance records, leave rows, and vendor operations include organization scoping. Platform reports intentionally span organizations but are separately guarded and aggregate-level.

This is a source review, not an adversarial integration test. No cross-tenant HTTP/API tests were run, and production data was not inspected.

## Subscription changes and access refresh

- Platform assignment (`assignSubscription`) immediately sets plan/status and copies plan entitlements into the tenant subscription snapshot. Activating requires an active price and rejects a workspace already over the target user cap.
- A paid commerce upgrade/subscribe/renewal updates `planId`, `priceId`, lifecycle dates, and the subscription entitlement snapshot only after payment verification. Upgrade requires a higher tier rank.
- Downgrade is scheduled to the renewal date, checks the lower plan’s seat cap, and is applied on verified renewal. It does not delete users or data. The current downgrade DTO accepts only Professional/Enterprise, and the service requires a lower tier; therefore there is no path to downgrade to Personal.
- Catalog plan edits do not update existing `TenantSubscription.entitlements` snapshots. Since both the access guard and `/auth/me` prefer the tenant snapshot over the current plan row, existing access can remain on old modules/limits after catalog entitlement edits until reassignment or a subsequent verified subscription transaction. This may be intentional snapshot behavior for billing integrity, but entitlement revocation/propagation requirements are not explicit.
- The local database has no subscription records, so no live upgrade/downgrade transition could be observed. Production behavior was not queried.

## Priority findings and recommended fixes

### P0 — Close the no-subscription and invalid-entitlement fail-open path

The global subscription guard allows every tenant route when there is no subscription row; null/invalid module configuration also avoids the module denial. `/auth/me` then marks all modules as available. This makes module restrictions ineffective for unassigned/legacy tenants and is the current local behavior. Replace the compatibility bypass with a bounded, explicit migration/grace state and deny paid module routes when an active subscription lacks a valid module array. Preserve a narrow renewal/billing/security route allowlist.

### P1 — Define and publish the actual requested plans

There is no Personal plan, and Professional exists only as a source fixture in this local state. The migration seed vocabulary (`starter`, `growth`, `enterprise`) conflicts with commerce/platform code (`professional`, `enterprise`). Establish one authoritative plan catalog, explicitly decide whether Personal is a tenant plan or personal-account experience, and ensure migrations/bootstrap, plan UI, checkout, subscription APIs, demo fixtures, and published marketing all use the same keys/entitlements. Do not market fixture caps/modules as live until active catalog rows and prices match.

### P1 — Enforce advertised storage limits

Either implement tenant storage accounting and upload-time enforcement for `maxStorageMb`, including concurrent-upload safety, or remove the limit from plan editor and public/checkout displays.

### P1 — Correct seat semantics and deactivation accounting

Choose whether plan caps mean registered users or employees. Current code counts memberships (including administrators) but labels usage as employees; it also counts inactive memberships. Align names, enforcement, billing calculations, downgrade checks, and UI copy. Decide whether inactive/deactivated users continue consuming paid seats and enforce that consistently.

### P1 — Define snapshot propagation policy

Document whether existing tenants retain immutable entitlement snapshots or inherit catalog edits. If updates/revocations should take effect, add an explicit safe propagation/version policy and audit event; if snapshots are intentional, show the effective snapshot and version in admin tools so plan edits do not appear to change existing tenants silently.

### P2 — Confirm HR operational role policy

HR Manager cannot approve/finalize payroll or manage job offers in the inspected role grants. This currently fails closed and the UI hides those actions. Confirm whether that is intentional; if HR should complete these workflows, add those exact role grants through the established role permission management flow rather than broadening other HR permissions.

### P2 — Reconcile plan configuration copies and label demo values

The inactive migration seeds, current plan allowlists, and demo plan seeders describe different catalogs. Consolidate the authoritative definition and label demo fixtures so seed values cannot be confused with customer entitlements.

## Verification limits

- Read-only local database inspection confirmed the plan rows, no price rows, no tenant subscriptions, and the role grants summarized above.
- Source was inspected for navigation, guards, module configuration, plan-limit service, relevant module controllers/services, reports, subscription lifecycle, assignment, and checkout payment application.
- No tests/builds were executed. Findings are static-source and local-database observations, not production validation.
- No production database, deployed plan catalog, production role grants, or live subscription lifecycle was queried.
