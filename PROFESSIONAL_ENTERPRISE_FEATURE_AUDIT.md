# Professional and Enterprise Feature Audit

## Scope and approach

Reviewed the Prisma schema/migrations, plan validation and module access, subscription snapshot behavior, attendance, leave, documents/storage, payroll, vendors, reports, role guards, and frontend navigation. The project has existing domain services for the core HR modules; this work should extend their entitlement and authorization paths. It does not have Prisma models or feature modules for asset management, employee helpdesk, or training/development. The AI route is represented in plan/navigation configuration, but a chatbot provider/service is not present in the inspected API module tree.

## Existing architecture found

- `SubscriptionPlan.entitlements` and `TenantSubscription.entitlements` are JSON snapshots. Billing and provisioning preserve subscription snapshots; changes to catalog configuration do not silently reprice existing subscriptions.
- `PlanPrice` versions are unique by plan, billing interval, currency, and version. The existing pricing migrations version monthly/yearly INR prices without deleting historical payment/order records.
- `PLAN_MODULES` in `apps/api/src/platform/plan-configuration.ts` is the supported module registry. `validatePlanEntitlements` validates the existing seat, storage, per-user fee, modules, and attendance-location keys. The global `SubscriptionAccessGuard` gates matching backend paths, while role permission guards remain separate.
- The employee and registered-user limits are distinct: employee counting follows employee memberships/profile semantics; registered user counting excludes platform users. Invitations and onboarding use `PlanEntitlementService`.
- Attendance already requires a captured image and stores optional GPS columns. It requires GPS when the subscription snapshot says `attendanceLocationRequired=true`. The browser capture component currently requests GPS even when the flag is false, and the service accepts and persists unsolicited coordinates for Professional; those are gaps.
- Leave has existing balance, applications, types, approvals, and organization-scoped service/permission checks. Basic and advanced leave are not separate modules today; advanced reporting access is not explicitly distinguished at the leave routes.
- Documents already have tenant-scoped employee/document/version/review models, encrypted private storage, MIME/signature checks, configured per-file limits, expiry/status metadata, and role-aware sensitive-document checks. There is no plan-based maximum-document count or organization storage quota enforcement/usage summary.
- Payroll stores period and payroll records and uses role/tenant checks. Existing payslip output is based on persisted payroll fields; a distinct standard-vs-detailed entitlement/rendering boundary was not found.
- Vendor management is an existing tenant-scoped module and is listed as a plan module. The Enterprise plan includes it in the approved catalog.
- `Sidebar` and `AppShell` filter navigation by role permission and entitlement, and API route access is separately enforced by global guards. An upgrade drawer for Professional feature denials is not shared/implemented.
- Employee, HR Manager, Organization Admin, and platform permissions are persisted through Role/Permission records. Platform permissions are not inferred from tenant roles.

## Plan gaps before changes

- Entitlement validation did not support `maxDocumentsPerEmployee`, `attendanceImageCapture`, or advanced capability flags.
- The module registry did not include asset-management, employee-helpdesk, or training-development. These modules have no backend schema/service/UI implementation, so registry entries alone will not create usable functionality.
- Current plan configuration did not encode all named Professional-vs-Enterprise feature distinctions. Professional storage cap remains intentionally unspecified; only the existing per-file limit can be enforced until a total cap is approved.
- The existing AI route/module entitlement is only a plan/navigation placeholder without an AI implementation in the inspected API tree.

## Data safety

No database was reset or modified as part of the audit. Any catalog default updates will be repeatable and scoped to the existing HRM Professional and Enterprise plan identifiers. Subscription snapshots, payment records, invoices, and unrelated plans must remain intact. `hrm_dev` is not to be touched.
