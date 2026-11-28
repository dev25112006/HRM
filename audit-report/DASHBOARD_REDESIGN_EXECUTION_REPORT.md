# Dashboard redesign execution report

## Scope and changes

- Updated the organization and HR Manager dashboard route to pass the authenticated user into the analytics view. The HR dashboard now labels its HR operations focus and both organization roles see only report panels permitted by their actual permission set.
- Updated organization analytics in `apps/web/src/components/dashboard/DashboardAnalytics.tsx`: removed gradient KPI cards, added neutral theme-aware cards and loading/error values, and kept period, department, employment type, and attendance filters. Requests to employee, attendance, leave, recruitment, document, and payroll endpoints are enabled only when the current role has the corresponding permission (organization admins retain the backend's admin access).
- Kept the existing organization-scoped APIs and charts. Department and employment distributions use subdued theme colors; attendance and employee growth remain based on report responses.
- Updated the employee dashboard with theme-aware neutral cards and charts. Employee data remains loaded from the personal `/employees/me`, `/reports/personal`, and `/documents/me` routes and does not use organization-wide reports.
- Updated the platform dashboard and platform shell to use theme surfaces and restrained chart colors. It continues to use the existing `/platform/overview` response for organization, employee, subscription, and verified payment data.

## API investigation

The report controller exposes separate permission-protected endpoints. The organization dashboard previously requested all of them for every non-employee user, including HR Managers who may not have each permission. That produces access errors (403) for unauthorized sections; those missing values were rendered as `?`. The frontend now skips endpoints outside the authenticated user's permissions and shows a readable unavailable state when an authorized request fails. No backend API contract or permission was changed.

`ReportsService` derives organization scope from the active membership and queries; its existing tests cover rejection of employee management reports and cross-organization query isolation. No API aggregation change was needed. The report brief mentions Internal Server Errors, but no authenticated live dashboard request or provided screenshot was available during this run, so a separate runtime 500 could not be reproduced or ruled out. Such errors remain visible in the widget error state.

## Verification

- `pnpm --filter @hrm/web typecheck` — passed.
- `pnpm --filter @hrm/api typecheck` — passed.
- `pnpm --filter @hrm/api exec jest --runInBand src/reports` — passed: 1 suite, 5 tests.
- `pnpm --filter @hrm/web test` — script exits successfully but reports that no web tests are configured.

No schema, migration, API permission, or database changes were made. Browser screenshots, authenticated live role checks, and interactive light/dark and responsive viewport checks remain unverified in this execution.
