# HRM dropdown inventory and code audit

Audit date: 2026-11-15. This is a source-code inventory from `rg` and file review; it is not a browser/role-by-role runtime test. A successful TypeScript check proves compilation, not that every option is populated in a live tenant.

| Module / control | Source | Option source and code-level disposition |
|---|---|---|
| Dashboard | `apps/web/src/app/dashboard/page.tsx` | No dropdown controls found. |
| Employee directory: department, status | `apps/web/src/components/employees/EmployeeDirectory.tsx` | Department values come from the tenant employee departments API; status values are supported employment statuses; selection is included in `fetchEmployees` query and resets pagination. API load errors have a visible message. |
| Employee row actions | `apps/web/src/components/ui/Dropdown.tsx`, `apps/web/src/components/employees/EmployeeDirectory.tsx` | View/edit/activate/deactivate actions are wired to navigation or the existing status API. Added menu semantics, Arrow Down focus, and Escape close/focus return. |
| Employee form: gender, employment type/status | `apps/web/src/components/employees/EmployeeForm.tsx`, `apps/web/src/lib/employeeMockData.ts` | Static enum options correspond to backend `Gender`, `EmploymentType`, and `EmploymentStatus`. |
| Employee form: department/designation/branch/manager | `apps/web/src/components/employees/EmployeeForm.tsx` | Existing tenant-scoped reference APIs populate choices; create/update endpoints validate reference IDs in the current organization. Empty lists now show field-specific setup hints. |
| Attendance manual employee | `apps/web/src/app/attendance/page.tsx` | Employee list comes from the permission-scoped employees API. Manual organization-wide actions are now shown only to an org admin or a user with `attendance.manage`; employee self-service uses the camera/location flow. |
| Leave application: leave type | `apps/web/src/app/leave/apply/page.tsx` | Active leave types loaded from the API; submission sends the selected ID. When none exist, the select and submit action are disabled and the page explains that an organization admin must configure a type. |
| Leave application: half-day period | `apps/web/src/app/leave/apply/page.tsx` | Static `FIRST_HALF` / `SECOND_HALF` values match the leave enum. |
| Leave balances: employee, leave type, transaction type | `apps/web/src/app/leave/balances/page.tsx` | Employee/type options are API data; ledger transaction filter is a static domain enum; selections feed the corresponding query. |
| Payroll: component type/calculation | `apps/web/src/app/payroll/page.tsx` | Static `EARNING` / `DEDUCTION` and `FIXED` / `PERCENT_OF_BASE` domain options. |
| Payroll: structures, components, employees | `apps/web/src/app/payroll/page.tsx` | Options are loaded from payroll and employee APIs and submitted as IDs. Empty reference sets require setup before assignment. |
| Recruitment applications: candidate, opening, status | `apps/web/src/app/recruitment/applications/page.tsx` | Candidate/opening values are API-backed; status values are constrained workflow states; selection is passed into create/update calls. |
| Recruitment offers: candidate, opening, status | `apps/web/src/app/recruitment/offers/page.tsx` | Candidate/opening options are API-backed; offer state values are workflow states. |
| Recruitment interviews: application | `apps/web/src/app/recruitment/interviews/page.tsx` | Application list is API-backed and its selected application ID is used for create. |
| Vendors: status/category/date range and status action | `apps/web/src/app/vendors/page.tsx` | Status options use vendor status enums; categories are returned from tenant vendor data; filters update the list request. Status changes call the authorized API. Date controls are not dropdowns. |
| Book demo: organization size | `apps/web/src/app/book-demo/page.tsx` | Static size bands with explicit options. Runtime submission behavior was not browser-tested. |
| Checkout: product/plan/currency/interval | `apps/web/src/app/checkout/page.tsx` | Products/plans/prices come from the backend catalogue; interval values are the supported billing enum; currency is selected from plan price records. Backend remains authoritative for amount. |
| Platform invitations: organization | `apps/web/src/app/platform/invitations/page.tsx` | Organization choices are fetched from platform APIs; protected platform route. |
| Platform admin invitations: role/status | `apps/web/src/app/platform/admin-invitations/page.tsx` | Roles and invitation states are backend-provided/configured and filtered through platform APIs. |
| Platform demo requests: filter/status | `apps/web/src/app/platform/demo-requests/page.tsx` | Status values reflect request workflow and updates call platform service. |
| Platform catalogue: product, plan, billing interval | `apps/web/src/app/platform/catalogue/page.tsx` | Product/plan values are backend catalogue records; billing interval is a supported enum; mutations use platform APIs. |
| Platform users: role | `apps/web/src/app/platform/users/page.tsx` | Role values are loaded from platform role API; backend authorization remains authoritative. |
| Platform organizations: status | `apps/web/src/app/platform/organizations/page.tsx` | Status options are organization workflow states; filter is sent to backend. |
| Platform subscriptions: organization, plan, status | `apps/web/src/app/platform/subscriptions/page.tsx` | Organization/plan options and subscription rows use platform APIs; statuses follow subscription state model. |
| Shared select/pagination | `apps/web/src/components/ui/Select.tsx`, `apps/web/src/components/ui/Pagination.tsx` | Native select controls preserve browser keyboard/mobile behavior. Pagination sizes are finite predefined values. |
| Top bar menus and command search | `apps/web/src/components/layout/Notifications.tsx`, `ProfileMenu.tsx`, `GlobalSearch.tsx`, `CommandPalette.tsx` | These are menus/search overlays rather than record-choice dropdowns. Their live API data/role behavior was not exhaustively exercised in this source audit. |

## Findings and limitations

- Leave application previously showed a blank leave-type select when a tenant had no active types; this now has a disabled empty state and disables submission. Employee organization-reference fields now show setup hints if API data is empty.
- Other data-backed dropdowns rely on tenant records and therefore show no choices until those records exist; the checklist identifies those cases. Not every route was exercised against an empty database.
- The source has no dedicated attendance status/shift/date-range dropdown in the attendance page; it is not listed as a broken dropdown.
- Dropdown behavior in light/dark themes, mobile browsers, loading failure, and every user role remains **not runtime verified**. Run those checks in seeded test tenants before release.
- Employee CSV reference columns use tenant record IDs (`departmentId`, `designationId`, `branchId`, `managerId`) so the existing DTO and relation validator can enforce tenant scope; the template explains this.
