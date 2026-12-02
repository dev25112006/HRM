# Feature Verification Matrix

Audit date: 2026-11-18 (Asia/Kolkata). **PASS** means the specified behavior was exercised successfully in an isolated environment. Unit tests are recorded as evidence, not as an end-to-end pass. Page rendering or route generation alone is not feature verification.

| Feature / workflow | Automated evidence in this run | E2E result | Remaining verification |
|---|---|---|---|
| Login, logout, refresh, session expiry, role redirects (all four roles) | Auth controller/service, activation, password-reset and JWT guard specs pass | **NOT TESTED** | Browser/account journeys unavailable |
| Unauthorized access and role permissions | Guard/service specs pass | **NOT TESTED** | Direct negative requests per role and tenant needed |
| Create/update organization; org-admin permissions; tenant isolation | Platform service specs pass | **NOT TESTED** | Isolated DB with two organizations and role sessions needed |
| Employees: create/edit/view/search/filter/deactivate | Employee service and CSV specs pass | **NOT TESTED** | Persisted CRUD and cross-tenant/role checks needed |
| Attendance: punch in/out, duplicate prevention, history | Controller, service and DTO specs pass | **NOT TESTED** | Persisted user journey needed |
| Attendance image/location capture | Evidence storage specs pass | **NOT TESTED** | Browser camera/location and device permission flow not exercised |
| Leave: submit, approve/reject, cancel and balance updates | Controller, service and query specs pass | **NOT TESTED** | Persisted ledger/balance sequence and notification needed |
| Leave approval authorization | Auth/role code and unit coverage | **NOT TESTED** | Negative employee/unauthorized-role API calls needed |
| Payroll: salary records, calculations, approval and payslips | Payroll service specs pass | **NOT TESTED** | Isolated realistic calculation fixtures and payslip permissions needed |
| Recruitment: jobs, candidates, applications, interview stages/status | Recruitment service specs pass | **NOT TESTED** | Persisted multi-stage journey needed |
| Vendors: create/edit/view, tenant restriction and permissions | Vendor service specs pass | **NOT TESTED** | Two-tenant API/browser checks needed |
| Platform: organizations, users/invitations, plans/subscriptions, catalogue, orders/payments, documents, reports and audit logs | Platform, commerce, provisioning, documents and reports API specs pass | **NOT TESTED** | Integrated platform-admin session journey needed |
| Sidebar/navigation, error/loading/empty states, responsive layout, theme | No web test suite (`test` script is a placeholder) | **BLOCKED** | CUA browser host unavailable; no local app listener |
| JavaScript console, failed network requests, payload correctness | No browser session | **BLOCKED** | Browser host unavailable |
| Email invitation and notification delivery | Mocked HTTP relay unit paths only | **BLOCKED** | No `EMAIL_PROVIDER_URL` / `EMAIL_PROVIDER_API_KEY`; no controlled recipient delivery |
| PayU hash validation and internal payment logic | PayU service/hash and commerce specs pass | **BLOCKED** | Provider test credentials absent; sandbox transaction and callback not executed |
| PayU callback authenticity, status transitions, duplicate transaction handling | Unit-level logic covered in part | **BLOCKED** | Require a successful PayU sandbox transaction; do not call PayU verified before then |
| API unit suite | 38 suites / 346 tests pass (`pnpm --filter @hrm/api test -- --runInBand`) | **PASS** | This result is limited to automated code-level tests |
| Web automated suite | Placeholder script only | **NOT TESTED** | Add browser/component automation when environment is available |

## Environment and safety

No production data was changed and no real payment or external email was initiated. `.env` contains a database URL and demo account identifiers, but the database was not shown to be an isolated disposable test database; no seeding or mutations were attempted. Browser testing was blocked because the browser access host was unavailable and no local web/API listener was found. Email provider settings and PayU merchant settings were absent from `.env`.

Detailed role/workflow dispositions and the exact closure requirements are in [SPRINT_PART_5_E2E_INTEGRATIONS.md](SPRINT_PART_5_E2E_INTEGRATIONS.md).

## Final release candidate update — 2026-11-18 (supersedes older verification table)

| Area | Current status | Current evidence |
|---|---|---|
| Platform Admin, Organization Admin, HR Manager, Employee real workflows | BLOCKED end-to-end | API unit suite passes (38 suites/346 tests), but no isolated database/browser role journey was run |
| Tenant isolation | BLOCKED end-to-end | Static tenant-scope review found no confirmed bypass in sampled services; existing DB suite targets `hrm_dev` and was not run |
| Login/logout/session/permissions | PARTIALLY PASS (unit) / BLOCKED (browser) | Auth/Origin/CORS tests are in passing API unit suite; no actual browser session/redirect/expiry test |
| Core employee/attendance/leave/payroll/recruitment/vendor/platform business flows | PARTIALLY PASS (unit) / BLOCKED (DB/API E2E) | Service unit specs passed; workflows were not submitted through an isolated real database |
| Email delivery | BLOCKED | Provider URL/key not present in environment key inventory; only mocked relay tests |
| PayU | PASS for unit hash/service paths only; BLOCKED externally | No merchant sandbox credentials or transaction/callback run |
| API production build | FAIL | Prisma engine DLL rename returns EPERM before Nest compilation |
| Web production build | FAIL | Existing output has EINVAL readlink; isolated output attempt returns spawn EPERM |
| API / web typecheck | PASS / PASS | Exit 0 |
| API lint / web lint | PASS with warnings / PASS with warnings | API 262 warnings; web 43 warning occurrences; no lint errors |
| API tests | PASS | 38 suites / 346 tests |
| Browser checks | BLOCKED | Browser access host unavailable |
| Performance | NOT TESTED | No safe representative load or query-plan environment |
| Database backup/restore | BLOCKED / NOT TESTED | No disposable database or restore drill; provider config unverified |

The web package test command remains a no-op. A build only establishes compilation when it passes and does not establish interactive workflow behavior. See `SPRINT_PART_5_E2E_INTEGRATIONS.md` for role and provider evidence limits.

## Final release-candidate verification — 2026-11-18

This current pass supersedes conflicting earlier check results. API production build still fails during Prisma Client generation with Windows DLL rename `EPERM`, including an approved outside-sandbox retry. Web production build passes only when directed to a fresh isolated output directory and run outside the sandbox; default `.next-production` failed `EINVAL`, and the sandboxed isolated build failed worker spawn `EPERM`. Shared package build and API/web typechecks pass. API lint exits zero with 264 warnings; web lint exits zero with 43 warnings and reports `next lint` deprecation. Full API unit suite: 38 suites / 346 tests pass. No isolated DB integration or browser E2E ran. A fresh `pnpm audit --prod` found 9 production advisories (5 high / 4 moderate). Docker access is denied, test DB/backup preflight inputs are absent, and the configured E2E target is `hrm_dev`, not an established isolated database. Email/PayU settings are absent; no backup restore or load test occurred.

The web build initially modified `apps/web/tsconfig.json` and `apps/web/next-env.d.ts` to point at its temporary output; those generated edits were restored. No product implementation files were changed in this final verification. Source review identified an uncapped `GET /organizations` limit with eager membership/role-permission includes; measure and add a maximum before release. Metadata-only log scan found 32 short `token` and 64 short `password` assignment matches in stale `api-live.log`; values were withheld and no conclusion about actual secrets is made. An owner should inspect a sanitized copy and rotate any real credential if present. See `FINAL_RELEASE_CANDIDATE_REPORT.md` for detailed evidence, disposition and blockers. Final decision: **NOT READY FOR DEPLOYMENT**.
