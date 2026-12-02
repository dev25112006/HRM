# Professional vs Enterprise Implementation Report

## Completed in this change

- Added `PROFESSIONAL_ENTERPRISE_FEATURE_AUDIT.md` describing the existing entitlement, billing snapshot, attendance, leave, document, payroll, vendor, role, and navigation architecture and identified feature gaps.
- Expanded plan entitlement validation with `maxDocumentsPerEmployee`, supported typed capability flags, and the module keys `asset-management`, `employee-helpdesk`, and `training-development`. Existing module identifiers and legacy aliases remain supported.
- Added a repeatable, catalog-only migration scoped to the existing HRM Professional and Enterprise plans. It configures the requested 15/60 employee and registered-user limits, per-user fees (INR 49/59), image/GPS switches, Enterprise capabilities, and module distinctions while retaining unrelated module entries. It does not touch tenant subscription snapshots, prices, payments, invoices, or other plans. The migration has **not** been applied to a database; no database was reset or modified, and `hrm_dev` was not accessed.
- Extended Super Admin plan management to edit document-per-employee limits and capability flags. This change does not set a Professional total storage cap because the business has not approved a value; any already-configured `maxStorageMb` value is preserved. Verify the live catalog before deployment.
- Professional attendance no longer requests GPS in the browser. Backend rejects unsolicited GPS evidence on plans without location entitlement, so coordinates are not persisted. The existing image requirement remains. Authorized admins/HR users can open an Enterprise GPS upgrade drawer that links to the existing subscription flow; Employee accounts do not see that promotion. Enterprise GPS permission denial remains non-blocking for unrelated attendance actions (location is required only at punch submit according to the current entitlement).
- Added a server-side Professional limit of two uploaded document records per employee and enforcement for configured organization storage caps. Upload checks run under a tenant-row lock/serializable transaction, preserving tenant isolation and encrypted file storage. The employee document page reports the employee count and organization storage usage; an unset total storage cap is reported as unconfigured.
- Employee payroll record responses now distinguish `STANDARD` and `DETAILED` payslips. Detailed component lines are returned only when the subscription snapshot explicitly grants `detailedPayslips`; legacy snapshots fail closed to standard output. Values continue to come from stored payroll calculation details.
- Existing leave management, vendor management, role permission guards, document review/download security, payroll authorization, and module navigation were preserved.

## Not implemented / remaining blockers

- Asset Management, Employee Helpdesk, and Training & Development have no existing data models, backend services/controllers, frontend routes, or permission catalog in this repository. This change registers their entitlement keys and adds the plan capability flags, but it does **not** create functional modules. Building those safely requires new tenant-scoped schemas, role permissions, APIs, user interfaces, and migrations.
- The AI chatbot has a legacy `ai-reporting` entitlement/route placeholder but no chatbot implementation/provider in the inspected API. No AI integration was fabricated.
- Advanced Leave actions, department trends, audit analytics, and advanced leave policy configuration are not newly implemented. Existing basic leave requests, balances, types, approvals, and reports remain.
- Standard/detail payslip response shaping is implemented for API read paths and the employee payslip UI displays persisted base and (where entitled) component amounts. A separate PDF payslip generator was not found in the inspected payroll module, so PDF parity could not be delivered or verified.
- Document custom types, requirement configuration, category metadata, expiry tracking, and review status already exist. The new cap enforcement does not redesign those workflows. Total storage quota enforcement is inactive wherever `maxStorageMb` is unset; the current live catalog value was not inspected because no database was accessed.
- The Professional GPS drawer is wired to the existing `/subscription` page; preserving a specific attempted action after upgrade is not available in the current checkout flow.
- Role and tenant guards are preserved, but there is no end-to-end browser test for the drawer, camera, denied geolocation, document quota race behavior, or payslip display in this change.

## Files changed

- `PROFESSIONAL_ENTERPRISE_FEATURE_AUDIT.md`
- `apps/api/src/platform/plan-configuration.ts` and `apps/api/src/platform/plan-configuration.spec.ts`
- `apps/api/src/attendance/attendance.service.ts` and `apps/api/src/attendance/attendance.service.spec.ts`
- `apps/web/src/components/attendance/AttendanceProofCapture.tsx`
- `apps/api/src/documents/documents.service.ts`
- `apps/web/src/components/documents/document-api.ts` and `apps/web/src/components/documents/MyDocuments.tsx`
- `apps/api/src/payroll/payroll.service.ts`
- `apps/web/src/app/payroll/page.tsx`
- `apps/web/src/app/platform/plans/page.tsx`
- `apps/web/src/components/layout/AppShell.tsx`
- `apps/api/prisma/migrations/20261129170000_professional_enterprise_capabilities/migration.sql`
- `PROFESSIONAL_ENTERPRISE_IMPLEMENTATION_REPORT.md`

## Verification actually run

- Backend typecheck: `pnpm --filter @hrm/api typecheck` — passed after the service changes.
- Backend build: `pnpm --filter @hrm/api build` — passed after the service changes.
- Focused Jest: entitlement configuration, attendance, documents, payroll, and subscription access guard — 5 suites / 76 tests passed.
- Frontend production build with temporary build-only `NEXT_PUBLIC_API_BASE_URL=https://api.example.test` — passed after the attendance, document, and payroll UI changes. The initial sandbox build attempt hit Windows `spawn EPERM`; the retried elevated build completed.
- Node is `24.22.0`, while the workspace engine range is `>=24.22.1 <25`; pnpm emitted the engine warning. The build and tests did not fail because of it.

## Database / business follow-up

Apply the new migration through the normal migration pipeline in a separate authorized environment after review. Do not run `prisma migrate reset`. Confirm a Professional total storage cap in MB before setting `maxStorageMb`; the migration deliberately leaves it unset. Complete or explicitly de-scope the three new modules and the AI chatbot before representing Enterprise as having those functional capabilities.
