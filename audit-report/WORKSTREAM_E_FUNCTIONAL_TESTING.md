# Workstream E: Functional and Browser-Based Testing

Date: 2026-11-19  
Repository: `C:\Users\akash\OneDrive\Desktop\HRM software`  
Overall status: **BLOCKED for real browser and database-backed workflow verification; API unit suite PASS.** No production or real-user account was used, no database was connected, and no seed/migration/mutation was run.

## Verification matrix

Here, the status is for the requested end-to-end workflow. Unit evidence is listed separately and does not convert a blocked interactive/database journey into a pass.

| Workflow | Status | Evidence and limitation |
| --- | --- | --- |
| Authentication and account lifecycle (login, activation, reset, logout, refresh, redirects) | **BLOCKED** | Auth controller/service, activation, reset, JWT/session, cookie, and origin unit specs ran in the API suite. No isolated database account or browser session was available. |
| Organization onboarding and user invitations | **BLOCKED** | Platform/provisioning/invitation service unit coverage ran. No disposable database or controlled email relay is configured; invitation delivery and persistence were not exercised. |
| Employee creation, editing and deactivation | **BLOCKED** | Employee service and CSV specs passed as unit tests. No database-backed CRUD or browser form journey ran. |
| Attendance punch-in/out and image/location capture | **BLOCKED** | Attendance controller/service/DTO/storage unit tests passed. No browser camera/geolocation permission flow, device layout, or persisted punch journey was exercised. |
| Leave application, approvals and balance updates | **BLOCKED** | Leave controller/service/query unit specs passed. Database ledger/balance journey and role-specific browser approval flow were not exercised. |
| Payroll creation, processing and access restrictions | **BLOCKED** | Payroll service unit specs passed. No persisted calculation/approval/payslip or employee-versus-manager browser check was run. |
| Recruitment and candidate management | **BLOCKED** | Recruitment service unit specs passed. No persisted multi-stage candidate/interview/offer flow was run. |
| Vendor management and document workflows | **BLOCKED** | Vendor/document service and encrypted storage unit specs passed. No two-tenant CRUD, upload, review, or authorized file-download browser journey ran. |
| Reports, exports and dashboards | **BLOCKED** | Reports service unit specs passed. No real tenant data export or dashboard browser rendering/network check ran. |
| Platform Admin organizations, plans, subscriptions and billing | **BLOCKED** | Platform, commerce, PayU, and provisioning unit specs passed. No integrated platform-admin login, database-backed changes, payment-provider callback, or financial transaction was attempted. |
| Search, filtering, sorting and pagination | **BLOCKED** | Existing DTO/service unit specs, including platform query pagination, ran. No browser query interaction, result ordering, or rendered pagination journey was exercised. |
| Responsive desktop, tablet and mobile navigation | **BLOCKED** | Browser host was unavailable, so no viewport screenshots, navigation interactions, or layout observations were collected. |
| Browser console, failed network requests, accessibility and loading/empty/error states | **BLOCKED** | No browser session or local app listener was available. No screenshot or browser-console evidence exists. |
| Email invitations/reset notifications | **NOT TESTED** | Only mocked provider paths are covered by unit specs. No controlled recipient or configured email relay; no email was sent. |
| PayU/provider transaction and callback | **NOT TESTED** | Hash and service unit specs passed, but no provider test credentials/transaction/callback were used. No financial action was attempted. |

## Environment blockers and safety

- The browser inventory returned no browsers and the exact error `Browsers: Error: The browser access host is unavailable`.
- No process was listening on ports 3000 or 4000. The frontend/backend were not started: the browser host is unavailable, and prior workspace verification recorded Next.js `spawn EPERM` failures. Starting services without a browser would not provide the requested browser evidence.
- `apps/web/package.json` defines `test` as `echo "no tests yet" && exit 0`. Running it returned exit 0 but did not execute tests. No Playwright/Cypress project or browser test configuration is present; the `@playwright/test` occurrence in the lockfile is Next.js's optional peer dependency, not an installed project test suite.
- `apps/api/test/e2e.setup.ts` restricts the current database-backed E2E harness to local `hrm_dev`; the repository `.env` database name was classified as `hrm_dev`. Required backup/hash/manifest inputs for that suite are absent. The suite was not invoked and `hrm_dev` was not contacted.
- No isolated disposable PostgreSQL URL, isolated user fixtures, or safe E2E account inventory was provided. No test account was created and no existing account was used.
- Email and PayU service credentials are not configured for controlled external verification. No external service was accessed.

The existing E2E file `apps/api/test/e2e/hrms.e2e-spec.ts` contains a partial real-PostgreSQL workflow for Organization Admin, HR Manager and Employee, and some two-organization employee/attendance/leave/recruitment/payroll cases. It is not the test command that was run here, targets `hrm_dev` through its preflight, and does not cover all requested modules or browser surfaces. It must only be run after a safe isolated-database harness is provided; do not weaken it to permit `hrm_dev`.

## Commands and evidence

Executed from the repository root:

| Command/check | Exit/result | Test type and scope |
| --- | --- | --- |
| `pnpm --filter @hrm/api test -- --runInBand` | Exit 0 — **40 suites, 394 tests passed**. | API unit/controller/service/storage tests, mostly mocked dependencies; not DB integration or browser E2E. |
| `pnpm --filter @hrm/api typecheck` | Exit 0. | Static TypeScript check. |
| `pnpm --filter @hrm/web typecheck` | Exit 0. | Static TypeScript check; does not run UI behavior. |
| `pnpm --filter @hrm/web test` | Exit 0 — output was `no tests yet`. | No web tests executed. |
| Listener check for ports 3000 and 4000 | No listening process found. | Local service availability check only. |
| CUA browser inventory | No browsers; `Browsers: Error: The browser access host is unavailable`. | Real browser testing unavailable. |
| `pnpm --filter @hrm/api exec jest --config test/jest-e2e.json` | **Not run.** | Its setup preflight targets `hrm_dev`; violates the isolated-database safety requirement. |

No screenshots are included because no browser UI could be observed.

## Coverage interpretation and next steps

**PASS** applies to the API unit suite and typechecks only. No requested business workflow received a real browser or isolated-database E2E pass, and no confirmed functional bug was established from the available unit tests/static route inventory in this run. A browser route/page existing is not treated as evidence that it works.

To complete the blocked verification:

1. Provide a dedicated disposable PostgreSQL test database, clearly named as test-only, plus isolated fixture accounts/organizations. Update the existing E2E preflight to accept only that test database while keeping backup/manifest protections; do not use `hrm_dev` or production.
2. Provide a browser-capable runner and add a maintained Playwright test project/configuration with isolated base URL, deterministic test identities, cleanup limited to fixture IDs, and no production secrets. Add role journeys and negative access checks across all requested modules.
3. Run desktop/tablet/mobile viewport checks, inspect console/network failures, and retain screenshots only for layout defects or useful regressions.
4. Configure a controlled test email sink and provider sandbox only if external delivery/callback behavior must be verified. Do not run a financial transaction without the provider's approved sandbox test flow.
5. Record separate API unit, DB integration, and browser E2E outcomes. Keep any blocked workflow marked **BLOCKED** until its isolated environment is available and its visible/persisted result is verified.
