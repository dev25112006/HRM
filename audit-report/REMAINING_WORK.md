# Remaining Work and Next Steps

Updated 2026-11-18. Ordered for the next execution session; no database mutation, deploy, or provider transaction is authorized by this report.

## Completed in this continuation

- Re-inspected current Git branch/status and preserved all existing changes.
- Verified the actual project root and read the pasted master brief.
- Revalidated Prisma schema and local migration status: 19 migrations, `hrm_dev` up to date.
- API typecheck, web typecheck, all 336 API tests, focused commerce/OriginGuard tests, API lint, web lint, and web production build passed.
- Closed absent-origin CSRF gap for cookie-bearing state-changing requests with tests; set API security response headers.
- Corrected API lint error and stale deployment instructions.
- Wrote the nine requested audit documents.

## Outstanding tasks

### High priority before production

1. **API clean build:** Current `pnpm --filter @hrm/api build` fails at Prisma Client generation with Windows query-engine DLL rename `EPERM`; direct Nest compile encountered a locked `apps/api/dist` source map. Do not stop the existing API process without user direction. Next: run the unchanged command in CI or when the API process has exited, and record the actual result.
2. **Tenant isolation integration:** Configure an isolated test database; create two test organizations/users; prove positive own-tenant and 403/404 cross-tenant behavior for employee, attendance, leave, payroll, vendor, document, and report routes. Do not use customer/prod data.
3. **Role workflows:** Run browser/API journeys independently for Platform Admin, Organization Admin, HR Manager and Employee, including explicit unauthorized cases.
4. **Production cookie routing:** Choose same-registrable-domain HTTPS app/API custom domains, configure exact CORS origin, then test login, refresh, logout and CSRF behavior in a real browser.
5. **Provider acceptance:** Configure email sandbox and verify password reset/welcome delivery; configure PayU test merchant and execute callback/webhook/verification flow. Keep payment sandbox until successful evidence exists.
6. **Data recovery:** Configure encrypted durable document volume and database backups; conduct and document a restore drill.
7. **Observability/throttling:** Configure centralized error monitoring and shared edge/API rate limits, with redaction and alerting.

### Medium priority

8. Re-run dependency audit, review the recorded 9 advisories (5 high/4 moderate), and apply compatible updates with regression checks.
9. Add frontend tests (the package script is currently a no-op), browser smoke flows, and API integration tests.
10. Reconcile lint warnings: API 262 warnings; web warnings include unused values, `<img>` and missing hook dependencies.
11. Run paginated collection coverage, query-plan inspection and representative load tests; report measured duration/concurrency/latencies/errors without inferred capacity.
12. Verify user-facing routes for loading/empty/error states, keyboard/mobile layout, theme variants, and actions; browser visual checking was unavailable in this session.
13. Verify deployment rollback/forward compatibility, production health checks, SMTP/email provider failure modes, and PayU operations before release.

## Final recommendation

**NOT READY FOR DEPLOYMENT** until all high-priority items are completed with evidence. Current successful unit/build checks are necessary but do not establish end-to-end workflow or production operations readiness.

## Final RC verification addendum — 2026-11-18

Current test/build evidence supersedes prior entries: API suite PASS (38 suites/346 tests), typechecks PASS, shared build PASS, lint exits zero with 264 API and 43 web warnings; API production build fails on Prisma Windows DLL rename `EPERM`; web production build passes with fresh isolated output outside the sandbox after default and sandboxed attempts failed. Fresh dependency audit reports 9 advisories (5 high/4 moderate). Integration/browser/email/PayU/restore/performance checks remain blocked or not tested. Exact actions are in `FINAL_RELEASE_CANDIDATE_REPORT.md`. Do not stage/commit automatically; current tree contains extensive pre-existing modified and untracked files. Final decision: **NOT READY FOR DEPLOYMENT**.

## Final release-candidate verification — 2026-11-18

This current pass supersedes conflicting earlier check results. API production build still fails during Prisma Client generation with Windows DLL rename `EPERM`, including an approved outside-sandbox retry. Web production build passes only when directed to a fresh isolated output directory and run outside the sandbox; default `.next-production` failed `EINVAL`, and the sandboxed isolated build failed worker spawn `EPERM`. Shared package build and API/web typechecks pass. API lint exits zero with 264 warnings; web lint exits zero with 43 warnings and reports `next lint` deprecation. Full API unit suite: 38 suites / 346 tests pass. No isolated DB integration or browser E2E ran. A fresh `pnpm audit --prod` found 9 production advisories (5 high / 4 moderate). Docker access is denied, test DB/backup preflight inputs are absent, and the configured E2E target is `hrm_dev`, not an established isolated database. Email/PayU settings are absent; no backup restore or load test occurred.

The web build initially modified `apps/web/tsconfig.json` and `apps/web/next-env.d.ts` to point at its temporary output; those generated edits were restored. No product implementation files were changed in this final verification. Source review identified an uncapped `GET /organizations` limit with eager membership/role-permission includes; measure and add a maximum before release. Metadata-only log scan found 32 short `token` and 64 short `password` assignment matches in stale `api-live.log`; values were withheld and no conclusion about actual secrets is made. An owner should inspect a sanitized copy and rotate any real credential if present. See `FINAL_RELEASE_CANDIDATE_REPORT.md` for detailed evidence, disposition and blockers. Final decision: **NOT READY FOR DEPLOYMENT**.
