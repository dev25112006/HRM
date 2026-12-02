# Sprint Part 5: E2E and External Integration Verification

Date: 2026-11-18. Scope: final code/release-candidate checks in the authoritative Desktop repository. No deploy, migration, payment, seed, data reset, or production mutation was performed.

## Test environment / evidence boundaries

- API unit suite: **PASS**, 38 suites / 346 tests (`pnpm --filter @hrm/api test -- --runInBand`). These tests include substantial mocked service/controller coverage; they are not database-backed business workflow proof.
- Focused auth/config test rerun after lint cleanup: **PASS**, 1 suite / 6 tests.
- Tenant E2E integration suite: **BLOCKED / NOT RUN**. The existing `apps/api/test/e2e.setup.ts` and `apps/api/test/e2e/hrms.e2e-spec.ts` hardcode local `hrm_dev`, setup/cleanup rows there, and require Docker Compose, backup/hash inputs, and an external fixture manifest. They do not use a dedicated isolated test database. Docker daemon access currently returns permission denied. Under the explicit test safety rules, this suite was not run.
- Browser E2E: **BLOCKED**. CUA reports the browser access host unavailable. No browser console/network/UI observations were made.
- External email and payment: **BLOCKED**. `.env` key names were checked without printing values; no email relay URL/key or PayU merchant key/salt are configured. No real email or sandbox transaction was attempted.

## Final command results

| Command/check | Result |
|---|---|
| `pnpm --filter @hrm/api lint` | PASS, 0 errors / 262 warnings |
| `pnpm --filter @hrm/web lint` | PASS, 43 warning occurrences; `next lint` also emits a deprecation notice |
| `pnpm --filter @hrm/shared build` | PASS; `packages/shared/dist/index.js` and `.d.ts` exist |
| `pnpm --filter @hrm/api typecheck` | PASS, exit 0 |
| `pnpm --filter @hrm/web typecheck` | PASS, exit 0 |
| `pnpm --filter @hrm/api test -- --runInBand` | PASS, 38 suites / 346 tests |
| `pnpm --filter @hrm/api build` | FAIL before Nest compile: Prisma engine DLL rename returned Windows `EPERM` into `query_engine-windows.dll.node`; existing Node processes were not stopped and generated files were not deleted |
| `pnpm --filter @hrm/web build` | FAIL against existing `.next-production`: `EINVAL readlink` on existing static output path. Retried using new isolated `.next-rc-verification-20261118` output, then failed with process `spawn EPERM`. Existing `.next*` outputs were preserved |
| `pnpm audit --prod` | BLOCKED, registry request failed `ECONNREFUSED 127.0.0.1:9`; last known audit from prior report was 9 advisories (5 high / 4 moderate), not freshly confirmed |
| `pnpm --filter @hrm/api exec prisma validate --schema prisma/schema.prisma` | Previously passed schema-only with dummy URL; no live DB connection |
| `pnpm --filter @hrm/api exec prisma migrate status --schema prisma/schema.prisma` | BLOCKED in current attempt before migration query: Prisma schema engine `spawn EPERM`; earlier report's local `hrm_dev` up-to-date result is historical, not current verification |

## Workflow status by role and feature

| Role / workflow | Status | Evidence / limit |
|---|---|---|
| Platform Admin: auth/login/logout/expiry/redirect/access | BLOCKED | Auth and platform unit specs pass; no actual DB/browser session journey |
| Organization Admin: auth, organization CRUD/settings, employee/vendor/leave/payroll access | BLOCKED | Service/controller unit evidence exists, including vendor permission checks; no isolated-tenant API journey |
| HR Manager: employees, attendance, leave approval, payroll/recruitment/documents/vendors | BLOCKED | Unit tests pass for multiple services; no real authenticated API or browser workflow |
| Employee: self profile, attendance, leave, payslip, own documents | BLOCKED | Unit tests cover service rules, but no real end-to-end role journey or own/other employee check in the requested test database |
| Tenant isolation | BLOCKED | Static review found JWT-derived tenant scope in sampled services; existing E2E cases cover some employee/attendance/leave/recruitment/payroll IDs but cannot safely run and do not span the whole requested matrix |
| PayU cryptographic/hash unit checks | PASS (unit only) | `payu-hash`, `payu.service`, commerce specs passed in full unit suite; this is not provider verification |
| PayU sandbox order/session/callback/webhook and duplicate handling against provider | BLOCKED | No merchant test credentials/provider callback execution; no transaction initiated |
| Email send/reset/invitation delivery | BLOCKED | Mocked relay paths only; no configured provider keys or controlled-recipient delivery |
| Browser console/network/responsive/theme/sidebar | BLOCKED | Browser host unavailable; no browser evidence |

For detailed scope of each workflow, see `FEATURE_VERIFICATION_MATRIX.md` and the final release report. A route/page or passing mock-based unit test is not marked as an end-to-end workflow pass.

## Security and deployment check summary

- Auth unit evidence verifies signed JWT and expiry checks, session revocation/refresh rotation, logout revocation logic, cookie flags and token omission from login JSON. Production cookie settings still require actual domains; `.env` lacks `AUTH_COOKIE_SAME_SITE` although production startup now requires it.
- Origin/CORS focused specs pass; exact production origin and cookie behavior are not tested on real domains. API header middleware is source-reviewed but no live response/browser test ran.
- Sensitive log values were not printed. Root logs are stale (Oct 29–Nov 6). The broad error scan matches historical build/runtime diagnostics; no current service logs were available. Existing `LOG_ERROR_REPORT.md` classifies them as stale; do not infer current runtime health from them.
- Render/Vercel manifests are absent. Render service build/start, PostgreSQL SSL/pooling/plan, live environment values, Vercel variables, health checks, backup provider configuration, and rollback have not been inspected in provider dashboards.
- Database restore drill and actual production backup evidence are absent. Uploads remain local filesystem-backed; Render persistence/object storage is unconfigured.
- No load test, production-like query plan, slow query telemetry, or frontend API-call measurement was available. No performance number is claimed.

## Current decision

**NOT READY FOR DEPLOYMENT.** The API and web production builds are currently blocked, and release-grade tenant, browser, external integration, and recoverability verification is missing. Resolve the human/provider blockers in `FINAL_RELEASE_CANDIDATE_REPORT.md` before staging or production approval.

## Final release-candidate verification — 2026-11-18

This current pass supersedes conflicting earlier check results. API production build still fails during Prisma Client generation with Windows DLL rename `EPERM`, including an approved outside-sandbox retry. Web production build passes only when directed to a fresh isolated output directory and run outside the sandbox; default `.next-production` failed `EINVAL`, and the sandboxed isolated build failed worker spawn `EPERM`. Shared package build and API/web typechecks pass. API lint exits zero with 264 warnings; web lint exits zero with 43 warnings and reports `next lint` deprecation. Full API unit suite: 38 suites / 346 tests pass. No isolated DB integration or browser E2E ran. A fresh `pnpm audit --prod` found 9 production advisories (5 high / 4 moderate). Docker access is denied, test DB/backup preflight inputs are absent, and the configured E2E target is `hrm_dev`, not an established isolated database. Email/PayU settings are absent; no backup restore or load test occurred.

The web build initially modified `apps/web/tsconfig.json` and `apps/web/next-env.d.ts` to point at its temporary output; those generated edits were restored. No product implementation files were changed in this final verification. Source review identified an uncapped `GET /organizations` limit with eager membership/role-permission includes; measure and add a maximum before release. Metadata-only log scan found 32 short `token` and 64 short `password` assignment matches in stale `api-live.log`; values were withheld and no conclusion about actual secrets is made. An owner should inspect a sanitized copy and rotate any real credential if present. See `FINAL_RELEASE_CANDIDATE_REPORT.md` for detailed evidence, disposition and blockers. Final decision: **NOT READY FOR DEPLOYMENT**.
