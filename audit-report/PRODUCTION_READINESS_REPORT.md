# MYR HRM Production Readiness Report

**Audit date:** 2026-11-17  
**Workspace audited:** `C:\Users\akash\OneDrive\Desktop\HRM software`  
**Verdict:** **3. NOT READY FOR PRODUCTION**

## 1. Executive summary

The repository contains a substantial multi-tenant HRM application with a Next.js web app, NestJS API, Prisma/PostgreSQL schema, and modules for employees, attendance, leave, payroll, recruitment, documents, vendors, reports, platform administration, commerce, and provisioning. API unit tests, schema validation, typechecks, and both application builds were exercised. One unsafe CORS policy was found and corrected.

Production readiness is not established. A PayU hosted checkout adapter, hash verification, Verify Payment reconciliation, callback handling, and result polling are implemented with unit coverage, but no merchant test transaction or provider end-to-end verification was possible. The database migration state could not be read, no isolated database or second-tenant environment was available for authorization and workflow tests, and external email delivery was not verified. Production operation also depends on durable private document storage and configured secrets/providers.

## 2. Architecture audit

- **Frontend:** Next.js 15 / React 19 app router, with a legacy `/organization` pages-router route. Production build generated the discovered routes successfully. Web test script is a placeholder (`no tests yet`).
- **Backend:** NestJS 11 modular API. Global request validation is configured with whitelist, forbidden unknown fields, and transformation. Auth, tenant/permission guards, health checks, HR workflows, documents, commerce, and provisioning modules are present.
- **Database:** PostgreSQL with Prisma 6.19.3. The schema declares organization-scoped composite relations and tenant indexes across many HR records. Prisma schema validation passed; deployed schema and migration history remain unknown because the status check could not connect through Prisma's engine.
- **Commerce:** Commerce orders, sandbox payments, PayU hosted checkout, signed callback/webhook ingestion, idempotency records, Verify Payment reconciliation, outbox, and provisioning records exist. PayU behavior has unit evidence but has not been verified with merchant credentials or end to end.
- **Infrastructure:** Docker Compose defines only PostgreSQL with a health check and persistent volume. It does not define API/web services, migrations, or production runtime health checks. The deployment guide describes external frontend/API/database hosting.
- **External services:** Email uses an optional generic HTTP relay. Document storage is encrypted local disk storage; it requires durable private storage and a production encryption key.

## 3. Module-by-module results

Status meanings: **Verified** means the named static or automated check passed; it does not imply a full real user journey. **Partial** means limited unit/build evidence exists. **Blocked** means external environment, credentials, or data were unavailable. **Not implemented** means the described integration is absent.

| Module / area | Test performed | Result | Defect or limitation |
|---|---|---|---|
| API build and TypeScript | API build and typecheck | Verified | Build passed; API typecheck passed after CORS fix. |
| Web routes and compilation | Next production build | Verified | Build and static generation passed across discovered routes. Warnings remain for unused imports/variables, `<img>`, and missing hook dependencies. |
| Web interactions / responsive behavior | No browser-driven test run | Blocked | Login, navigation, forms, settings persistence, responsive layouts, hydration, and error states were not exercised in a browser. |
| Authentication / sessions | API auth, activation, password reset, JWT guard unit suites | Partial | Unit coverage passed; no real-account login/refresh/logout/expiry journey or production email delivery test. |
| Roles / permissions / tenant isolation | Guard and service unit coverage; schema review | Partial | No two-organization database test or direct API negative authorization run; production isolation is not verified. |
| Employees | Service and CSV import unit suites; web build | Partial | No persisted create/edit/archive/search workflow or refresh verification against a database. |
| Attendance | Service, controller, DTO, evidence storage unit suites | Partial | No real punch workflow, shift/time-zone verification, device camera/location path, or cross-employee evidence authorization test. |
| Leave | Controller and service unit suites | Partial | No end-to-end application, balance ledger, approval, notification, or persistence test. |
| Payroll | Payroll service unit suite; web build | Partial | No real payroll calculation dataset, approval flow, payslip access test, or finance reconciliation. |
| Recruitment | Recruitment service unit suite; web build | Partial | No persisted candidate-to-offer journey or permission test. |
| Documents | Document service and storage unit suites; web build | Partial | Storage encryption/content checks exist; no deployed storage durability, upload/download permissions, tenant isolation, or recovery test. |
| Vendors, reports, settings | Service unit suites; web build | Partial | No browser-to-API persistence or role matrix verification. |
| Platform admin, plans, subscriptions | Platform service unit suite; web build | Partial | No live platform-admin journey or organization entitlement enforcement test against a test database. |
| Commerce / sandbox | Commerce, provisioning, and outbox unit suites | Partial | Signed sandbox webhook/idempotency behaviors have unit coverage; this does not verify a payment provider. |
| PayU hosted checkout | PayU hashing/service unit suites; code/config inspection | Partial / blocked for provider E2E | Hosted checkout fields, request/response hash validation, Verify Payment reconciliation, callback/webhook handling, idempotent payment updates, and result polling are implemented. No merchant credentials or test account were available; refunds and automatic renewals are not implemented. Do not accept real charges before merchant verification. |
| Email and background processing | Code/config inspection; commerce/outbox unit coverage | Partial | Optional HTTP relay credentials/delivery unavailable. Retry behavior has unit evidence only; no restart/recovery test against PostgreSQL. |
| Database migrations | `prisma validate`; migration status attempt | Partial / blocked | Schema is valid, but migration status failed in the Prisma schema engine. No migration deployment was run. |
| Docker / production startup | Compose and deployment guide review | Partial | Compose is database-only; production API/web startup, readiness dependencies, graceful shutdown, persistent document volume, and backups were not executed. |

## 4. Security report

- **Authentication:** HttpOnly cookies, production `secure` cookie option, password reset and account activation services, and JWT guards are present. Unit suites passed. Production account lifecycle and session invalidation were not exercised end to end.
- **Authorization and tenant isolation:** Tenant-aware schema relations and guards are present, but a test with two real organizations and negative API requests was not possible. Treat tenant isolation as unverified for production.
- **CORS:** `apps/api/src/main.ts` previously allowed any `http://localhost...` origin even when `NODE_ENV=production` and returned the first configured origin. It now allows exact configured origins and permits localhost only outside production. Requests with no Origin remain accepted without requiring CORS headers.
- **Rate limiting:** Auth throttling is held in process memory. It is not shared across API replicas and resets on restart; deployment behind multiple instances needs a shared limiter or gateway-level policy.
- **Files:** Document storage uses AES-256-GCM, opaque UUID names, private file modes, and content checks. Attendance evidence uses server-side image checks and private file modes. Production durability, encryption-key operations, and endpoint-level access control still need deployment verification.
- **Payment:** Sandbox webhook signatures are HMAC-verified with timestamp checks in the local flow. PayU request/response hashing and Verify Payment API reconciliation are implemented, but provider authenticity and callback behavior remain unverified without a merchant test transaction.
- **Secrets/configuration:** The production environment template leaves required secrets blank; PayU credentials are environment-only and are not exposed by the settings status endpoint. The deployment operator must populate values through a secret manager; the template is not itself deployable.
- **Dependency security:** On 2026-11-18, `pnpm audit --prod` reported 9 production advisories: 5 high and 4 moderate. Affected installed packages include PostCSS 8.4.31 (high and moderate advisories), React Router 6.30.6 (moderate), deepmerge-ts 7.1.5 (high), Zod 3.25.76 (high), and Multer 2.4.0 (high). Patched versions reported by npm include PostCSS 8.5.23 or later, React Router 7.18.0 or later, deepmerge-ts 8.0.0 or later, Zod 4.6.6 or later, and Multer 2.5.0 or later. These require compatibility review before upgrading; no dependencies were changed during this audit.

## 5. Database report

- Prisma schema validation: **passed**.
- Migration status: **blocked**; Prisma schema engine returned an error while connecting to local `hrm_dev`. Migration history and schema drift are unknown.
- Migration deployment: **not run**. No destructive database operation was performed.
- Tenant relationships: Composite organization-scoped relations and unique constraints are present in the schema. Actual deployed constraints and cross-tenant behavior were not verified.
- Indexes: Organization and common lookup indexes are defined. No query plans or production data volumes were available to assess index adequacy.
- Data integrity and recovery: No live data scan, backup, restore, or recovery drill was run.

## 6. Performance report

- Next build completed; the build listed all generated routes and reported shared first-load JS of approximately 102 KB for app-router routes. This is build output, not a runtime performance or load test.
- Lint warnings include non-optimized `<img>` usage, unused imports/variables, and missing React hook dependencies. These are follow-up quality/performance items, not proof of user-visible failure.
- API/database latency, N+1 behavior under realistic data, connection pooling, memory, concurrency, and load capacity were not measured.

## 7. PayU report

- PayU configuration status, hosted checkout form construction, request/response hash logic, Verify Payment API reconciliation, callback/webhook handling, payment status polling, and unit tests: **implemented / partially verified**.
- Merchant test checkout, real callback/webhook authenticity, subscription activation and persistence against PostgreSQL, refunds, and automatic recurring renewals: **blocked or not implemented**. The application-specific sandbox HMAC is separate from PayU verification.
- No test or production credentials were used and no payment charge was made.
- Production payments remain blocked until the implemented adapter is verified with merchant test credentials, provider callbacks, and idempotent end-to-end payment/subscription workflows. Keep live mode disabled until then.

## 8. Build and test report

| Command/check | Result |
|---|---|
| API typecheck | Passed after CORS change |
| Web typecheck | Passed |
| API build | Passed before and after CORS change |
| Web production build | Passed in isolated `.next-resume-verification-20261117`; lint warnings remain |
| API Jest | Passed on resume: 34 suites, 297 tests (after correcting three stale auth/activation test expectations) |
| Prisma schema validation | Passed |
| Prisma migration status | Blocked: Prisma schema engine/database connection error |
| Web tests | No tests are configured; package script prints `no tests yet` |
| E2E / browser workflows | Not run |
| Dependency security audit | Failed with findings: 9 production advisories (5 high, 4 moderate) |
| Load test | Not run |

## 9. Deployment checklist

- [ ] Populate `DATABASE_URL`, `JWT_SECRET`, and `DOCUMENT_STORAGE_ENCRYPTION_KEY` through production secret management.
- [ ] Confirm production migrations against a safe isolated database, review migration SQL, then schedule deployment with a verified backup and rollback plan.
- [ ] Configure exact `CORS_ORIGIN`, HTTPS, frontend/API domains, and secure cookie behavior at the hosting platform.
- [ ] Mount durable private storage for encrypted documents and test backup/restore and encryption-key recovery.
- [ ] Configure the email relay and verify invitation/reset messages end to end.
- [ ] Verify the implemented PayU adapter with merchant test credentials and end-to-end callbacks. Keep live mode disabled until that verification is complete.
- [ ] Add shared rate limiting or gateway controls before running multiple API replicas.
- [ ] Add dependency scanning, error monitoring, production logs without sensitive data, and health/readiness monitoring.
- [ ] Run browser and two-tenant API journeys in an isolated test environment.
- [ ] Document and exercise database backup restore and release rollback.

## 10. Remaining issues

| Severity | Issue | Reason / next action |
|---|---|---|
| High | PayU provider E2E remains unverified | Adapter and unit coverage exist, but merchant test credentials and a reachable test account are required to verify callbacks and subscription activation. Keep live payments disabled. |
| High | Production dependency vulnerabilities | `pnpm audit --prod` found 5 high and 4 moderate advisories in PostCSS, React Router, deepmerge-ts, Zod, and Multer. Review compatibility and update to patched versions, then rerun audit/build/tests. |
| High | Tenant isolation and critical HR workflows not verified end to end | Requires isolated PostgreSQL with two test organizations and API/browser negative tests. |
| High | Applied migration state unknown | Prisma migration status could not connect; inspect against a safe database before release. |
| High | Production storage durability not established | Current file storage is local; configure a durable private volume or supported object store and test restore. |
| Medium | Email delivery unverified | Configure relay and verify invitation/reset delivery and failure handling. |
| Medium | Auth throttling is in-memory | Use a shared limiter or edge protection for multi-instance deployments. |
| Medium | Dependency remediation remains pending | Review patched versions for compatibility, update affected packages, and rerun audit/build/tests. |
| Medium | No browser or E2E suite | Web package has no tests; automate critical journeys and responsive/auth failure cases. |
| Low | Web build lint warnings | Clean up unused values, hook dependencies, and `<img>` performance warnings as appropriate. |

## Final deployment verdict

**3. NOT READY FOR PRODUCTION** — Critical payment integration, actual tenant isolation, database migration state, durable production file storage, and real workflow verification remain incomplete or blocked. Builds and unit tests passing do not clear these blockers.
