# Reports module completion report

Date: 2026-11-16

## Finding

`apps/web/src/app/reports/page.tsx` rendered the heading, a generic description, and the literal “Reports page under construction” paragraph. There was no NestJS Reports module or `/reports` data API. Existing HR data was already persisted in the HRM Prisma models, so this implementation reuses the current models and adds no reporting tables.

## Implemented

- One Reports navigation entry is available in the tenant sidebar for organization admins, HR managers, and employees; the platform sidebar also links to the same Reports module.
- The Reports dashboard displays role-specific API results, date ranges, authorized internal sections, summary cards, distribution bars, time-series lines, tables, loading/error/empty states, refresh, and CSV download.
- Organization reports use live Prisma aggregate/group queries and organization-scoped SQL for department-level rollups. Optional department, designation, module-status and date filters are server validated; date ranges are capped at three years. Detailed rows are paginated/capped.
- Platform reports expose organization/user/employee counts, organization status and growth, employee distribution, subscription-plan/status distribution, and aggregate attendance, leave, recruitment, and payroll-period states. Platform organization/status/plan filters are supported. The API does not return personal employee, document, or payroll amounts.
- Employee reports derive their employee profile from `userId` and the authenticated organization membership. They return only that employee’s attendance history, leave requests/balances, required-document statuses/completion, and finalized payroll history when `payroll.view` is present.
- HR managers require the corresponding existing domain permission for every report section. Employee roles are explicitly denied every management report endpoint even though the existing `employees.view` permission allows employee-directory use. Organization admins retain the project’s established implicit organization-admin access behavior. Tenant queries always bind to the active organization membership; caller-provided organization IDs do not affect tenant queries.
- The platform endpoint is `GET /reports/platform`; `TenantGuard` permits this one route to reach its `PlatformGuard`, which requires the database-backed `platform.tenants.view` permission. Other platform report paths remain unavailable through tenant APIs.
- CSV is implemented on `GET /reports/export`; it uses the same role-scoped service methods and filters, escapes CSV content, and prefixes formula-like values to prevent spreadsheet formula injection.

## API inventory

| Method | Endpoint | Scope |
|---|---|---|
| GET | `/reports/overview` | Authorized organization report sections |
| GET | `/reports/workforce` | Organization workforce aggregates |
| GET | `/reports/attendance` | Organization attendance aggregates and paginated history |
| GET | `/reports/leave` | Organization leave status/type/department aggregates |
| GET | `/reports/payroll` | Permission-gated finalized payroll totals and department/month aggregates |
| GET | `/reports/recruitment` | Organization jobs, application stages, and interviews |
| GET | `/reports/documents` | Required document completion/status aggregates without document contents |
| GET | `/reports/vendors` | Organization vendor status/category aggregates |
| GET | `/reports/personal` | Session-derived employee’s own report data |
| GET | `/reports/platform` | Platform aggregates, protected by platform tenant-view permission |
| GET | `/reports/export?section=...` | Authorized CSV report export |

All endpoints accept supported `from`/`to` date filters; tenant endpoints also accept applicable department/designation/status filters. Platform reports accept organization, organization-status, and plan filters. No Prisma schema changes or migrations were needed.

## Files added or modified for Reports

- Added `apps/api/src/reports/reports.dto.ts`, `reports.controller.ts`, `reports.service.ts`, `reports.module.ts`, and `reports.service.spec.ts`.
- Modified `apps/api/src/app.module.ts` to register `ReportsModule`.
- Modified `apps/api/src/auth/tenant.guard.ts` to allow only `/reports/platform` through the tenant-context check; `PlatformGuard` and its permission remain mandatory.
- Replaced the under-construction page in `apps/web/src/app/reports/page.tsx` and added `apps/web/src/components/reports/ReportsDashboard.tsx`.
- Modified `apps/web/src/app/platform/layout.tsx` to add the one Reports link to platform navigation.

## Verification and limits

- API typecheck: passed.
- API build: passed.
- Web typecheck: passed.
- Full API Jest suite: 30 suites and 260 tests passed.
- Reports authorization suite: 5 tests passed, covering denied employee management access, denied organization overview for employees, tenant filter tampering, platform role denial, and session-derived employee identity.
- Prisma schema was validated with a validation-only `DATABASE_URL`; no database connection or migration application was performed.
- Next.js production build failed before compilation in this Windows/OneDrive workspace: one attempt returned `spawn EPERM`, and the final attempt returned `EINVAL: invalid argument, readlink` for `.next-production/diagnostics/build-diagnostics.json`. These are filesystem/build-output blockers, not Reports TypeScript errors. A browser/e2e run and PostgreSQL-backed integration test were not available in this session.

## Explicit limitations

- Exports support CSV only. Excel and PDF are not implemented.
- Date range is custom start/end input; shortcut presets such as this week or quarter are not included.
- Recruitment conversion rates are omitted because the current model does not provide a validated conversion definition.
- The repository has no module-usage event tracking; Reports does not invent module usage metrics.
- Platform activity is represented by available organization creation and subscription state data. There is no new activity-tracking model.
- Production runtime SQL behavior still requires verification against a connected PostgreSQL database. No existing data was modified.
