# API Endpoint Inventory

Source inventory from controller decorators in `apps/api/src` on 2026-11-18. Authentication and permissions are controller/method metadata layered over global guards. Unless marked public below, endpoints require authenticated access and are subject to tenant, permission and subscription guards; controller-level `Roles`, `Permissions`, `PlatformGuard` and `Public` decorators further constrain access. DTO validation is global (`whitelist`, `forbidNonWhitelisted`, `transform`). This inventory lists declared route patterns, not proof that every route was exercised.

## Health and authentication

| Controller | Endpoints |
|---|---|
| Health (`@Public`) | `GET /health`, `GET /health/readiness` |
| Auth (`@Public`) | `POST /auth/register` (returns 410), `POST /auth/login`, `POST /auth/password/forgot`, `POST /auth/password/reset`, `POST /auth/password/change-first-login`, `POST /auth/activate`, `POST /auth/demo-login`, `POST /auth/refresh`, `POST /auth/logout`, `GET /auth/me` |

## Workforce and organization operations

| Controller | Endpoints |
|---|---|
| Employees | `GET /employees`, `/employees/stats`, `/employees/me`, `/employees/departments`, `/employees/branches`, `/employees/designations`, `/employees/:id`; `PATCH /employees/me`, `/:id`, `/:id/status`; `POST /employees`, `/employees/import-csv` |
| Attendance | `GET /attendance`, `/attendance/summary`, `/attendance/shifts`, `/attendance/employees/:employeeId`, `/attendance/:id`, `/attendance/:id/evidence/:punch`; `POST /attendance/shifts`, `/attendance/shift-assignments`, `/attendance/check-in`, `/attendance/check-out`; `PATCH /attendance/shifts/:id`, `/attendance/:id` |
| Leave | `GET /leave/types`, `/leave/balances`, `/leave/balances/:employeeId`, `/leave/applications`, `/leave/applications/:id`, `/leave/approvals/pending`; `POST /leave/types`, `/leave/balances/adjust`, `/leave/applications`, `/leave/applications/:id/approve`, `/leave/applications/:id/reject`, `/leave/applications/:id/cancel`; `PATCH /leave/types/:id`, `/leave/types/:id/delete` |
| Payroll | `GET /payroll/dashboard`, `/payroll/salary-structures`, `/payroll/salary-components`, `/payroll/salary-assignments`, `/payroll/periods`, `/payroll/periods/:id/records`, `/payroll/periods/:id/summary`, `/payroll/my/records`, `/payroll/records/:id`; `POST /payroll/salary-structures`, `/payroll/salary-components`, `/payroll/salary-structures/:id/components`, `/payroll/salary-assignments`, `/payroll/periods`, `/payroll/periods/:id/calculate`, `/payroll/periods/:id/review`, `/payroll/periods/:id/approve`, `/payroll/periods/:id/finalize`; `PATCH /payroll/salary-assignments/:id/end-date` |
| Recruitment | `GET /recruitment/dashboard`, `/job-openings`, `/job-openings/:id`, `/candidates`, `/candidates/:id`, `/applications`, `/interviews`, `/offers`, `/offers/:id/eligible-employees`; `POST /recruitment/job-openings`, `/candidates`, `/applications`, `/interviews`, `/interviews/:id/feedback`, `/offers`, `/offers/:id/link-employee`; `PATCH /recruitment/job-openings/:id`, `/candidates/:id`, `/applications/:id/stage`, `/interviews/:id`, `/offers/:id/status`; `DELETE /recruitment/job-openings/:id`, `/candidates/:id` |
| Vendors | `GET /vendors`, `/vendors/stats`, `/vendors/export`, `/vendors/:id`; `POST /vendors`; `PATCH /vendors/:id`, `/vendors/:id/status`; `DELETE /vendors/:id` |
| Documents | `GET /documents/me`, `/types`, `/types/manage`, `/employees`, `/employees/:employeeId`, `/history/:documentId`, `/files/:versionId`, `/requirements`, `/reports`; `POST /documents/me/types/:typeId`, `/employees/:employeeId/types/:typeId`, `/versions/:versionId/review`, `/types`, `/requirements`; `PATCH /documents/types/:id` |
| Reports | `GET /reports/overview`, `/personal`, `/workforce`, `/attendance`, `/leave`, `/payroll`, `/recruitment`, `/documents`, `/vendors`, `/platform`, `/export` |
| Settings | `GET /settings/platform`, `/organization`, `/organization/roles`, `/organization/permissions`, `/personal`, `/personal/sessions`; `PATCH /settings/platform`, `/organization`, `/organization/roles/:roleId/permissions`, `/personal`, `/personal/password`; `DELETE /settings/personal/sessions/:sessionId`; `POST /settings/personal/sessions/revoke-others` |

## Platform, subscriptions and commerce

| Controller | Endpoints |
|---|---|
| Platform | `GET /platform/organizations`, `/organizations/:id`, `/organizations/:id/leave-types`, `/me`, `/documents/overview`, `/overview`, `/audit-logs`, `/provisioning/pending`, `/invitations`, `/demo-requests`, `/plans`, `/plans/modules`, `/organizations/:id/subscription`, `/users`, `/users/:id`, `/roles`, `/admin-invitations`; `POST /platform/provisioning/:orderId/create-admin`, `/provisioning/:orderId/resend-credentials`, `/invitations`, `/invitations/:id/revoke`, `/invitations/accept`, `/demo-requests`, `/organizations/:id/subscription`, `/admin-invitations`, `/admin-invitations/:id/revoke`, `/platform-admin-invitations/validate`, `/platform-admin-invitations/accept`; `PATCH /platform/organizations/:id/status`, `/demo-requests/:id/status`, `/plans`, `/organizations/:id/subscription/status`, `/users/:id`, `/users/:id/status` |
| Public platform controller (`@Public`) | `GET /public/plans`; `POST /public/demo-requests`, `/public/platform-admin-invitations/validate`, `/public/platform-admin-invitations/accept` |
| Organizations | `GET /organizations`, `/organizations/:id`; `POST /organizations/:id/suspend`, `/organizations/:id/reactivate` |
| Plans (platform role) | `GET /plans`, `/plans/:key`; `POST /plans/:orgId/change` |
| Subscriptions | `GET /subscriptions/current`, `/plans`, `/history`, `/payments`, `/:orgId`, `/`; `POST /subscriptions/checkout`, `/:orgId/status` |
| Trials | `POST /trials`, `/trials/:orgId/extend`, `/trials/:orgId/convert` |
| Users | `GET /users`, `/users/:id`; `POST /users`, `/users/:id` |
| Invitations | `POST /invitations`, `/invitations/:id/accept`, `/invitations/:id/revoke` |
| Audit logs | `GET /audit-logs`, `/audit-logs/action/:action` |
| Demo requests | `GET /demo-requests`; `POST /demo-requests`, `/demo-requests/:id/status`, `/demo-requests/:id/convert` |
| Provisioning | `POST /internal/v1/tenants/provision`; `GET /internal/v1/provisioning/:requestId` |
| Commerce (`/api/v1`) | `GET /products`, `/products/:productSlug/plans`, `/me/workspaces`, `/checkout/payments/:paymentId/status`, `/orders/:orderId`, `/admin/products`, `/admin/orders`, `/admin/payments`, `/admin/payments/payu/status`, `/admin/development-mailbox/:email`; `POST /checkout/orders`, `/checkout/orders/:orderId/payment-session`, `/payments/payu/return`, `/webhooks/payu`, `/webhooks/payments/:provider`, `/sandbox/payments/:paymentId/complete`, `/admin/products`, `/admin/plans`, `/admin/plans/:planId/prices`, `/admin/products/:productId/status`, `/admin/plans/:planId/update`, `/admin/provisioning/:jobId/retry`, `/admin/orders/:orderId/confirmation-email/retry` |

## Contract and verification notes

- Global guards: OriginGuard, JwtAuthGuard, TenantGuard, PermissionsGuard and SubscriptionAccessGuard. Health, auth, public platform and selected commerce provider/checkout methods use `@Public`; provider webhooks authenticate through their provider signature/secret logic, not user JWT.
- Commerce has both public catalog/order/payment flows and platform administration methods. Public sandbox completion must remain disabled in production per service checks.
- API tests are unit tests. No integration test database was configured, so response contracts, complete pagination/filter combinations, and cross-tenant isolation are not asserted across all listed endpoints in this audit.
- The public platform controller is in the same source file as the authenticated platform controller but has its own `/public` prefix; both are listed separately above.

## Final RC verification addendum — 2026-11-18

Current API and web production builds failed (API Prisma DLL `EPERM`; web existing `.next-production` readlink `EINVAL`, isolated output `spawn EPERM`). API lint passes with 262 warnings; web lint passes with 43 warning occurrences. The project still has no browser test suite and `apps/web` test script is a no-op. Full API unit tests pass 38 suites/346 tests, but all database-backed multi-role workflows remain blocked because the only E2E harness is hardcoded to `hrm_dev`. Browser environment was unavailable. No test DB/data was used. See the Part 5 and final RC reports for executable next steps.
