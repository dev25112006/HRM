# Sprint Part 2: Tenant Security

Date: 2026-11-18
Repository: `C:\Users\akash\OneDrive\Desktop\HRM software` (confirmed authoritative repository)
Status: **PARTIAL — no production sign-off**

## Completed investigation

Reviewed the Prisma tenant model patterns, global authentication/tenant/permission guards, and representative service/controller paths for employees, attendance, leave, payroll, recruitment, documents, vendors, reports, and organization settings.

Observed safeguards:

- The global `TenantGuard` requires an authenticated organization context on tenant routes; the JWT guard validates active organization membership. Platform routes are separately guarded and intentionally retain their existing cross-tenant role/permission scope.
- Sampled services derive `organizationId` from `user.orgId`/authenticated actor and scope list, detail, and mutations by that value. This includes employee and attendance profiles, leave applications, payroll periods/records, recruitment records, vendor filtering and exports, document SQL, reports, and organization settings.
- Employee self-service record resolution is tied to authenticated user ID. Attendance and leave employee resolution checks organization and only delegates access when the required permission is present.
- Document raw SQL paths inspected bind tenant IDs into relevant table joins and predicates. Vendor exports/stats use the same tenant-scoped filter as regular vendor listings.
- Client-provided organization identifiers are not used as the tenant source in the sampled tenant service methods. Platform APIs that accept organization IDs are intentionally platform-admin operations.

No confirmed cross-tenant authorization bypass was identified in the sampled source paths. No production-code changes were made because the audit has not established a safe, specific defect to fix; changing authorization speculatively could weaken legitimate RBAC or break Platform Admin behavior.

## Existing automated coverage and test results

The real PostgreSQL suite `apps/api/test/e2e/hrms.e2e-spec.ts` already creates primary/foreign organization fixtures and performs cross-tenant ID checks for employees, attendance, leave, recruitment, and payroll. Its current negative tests cover some detail/update/approval paths, not the complete requested matrix.

The current E2E fixture is unsafe and insufficient for this request:

- `apps/api/test/e2e.setup.ts` and the suite preflight explicitly require the local `hrm_dev` database.
- The preflight additionally expects a Docker Compose PostgreSQL container, an external backup path/hash, and an external manifest path. Docker is unavailable in this environment.
- Foreign-tenant fixture currently creates an Organization Admin and Employee only; foreign HR Manager is not instantiated.
- No tenant-negative integration cases were found for vendors, documents/files/reviews, reports/exports, organization settings/role management, and other organization-owned resources.
- It cannot be run against `hrm_dev` under the present instruction. No migration or destructive test was run.

Executed safe unit checks:

- `pnpm --filter @hrm/api test -- --runInBand src/vendors/vendors.service.spec.ts src/documents/documents.service.spec.ts` — **PASS**, 2 suites / 16 tests. These use mocked service dependencies and are not evidence of database-backed tenant isolation.
- `pnpm --filter @hrm/api typecheck` — completed without diagnostics (exit status 0).

The database-backed two-tenant suite was **not run**. No test database URL is configured; Docker daemon access is unavailable. `hrm_dev` was not queried or modified during this sprint part.

## Coverage not verified

The following requested behaviors remain unverified end-to-end with two real tenants and all six role identities: list/search leakage, cross-tenant create via supplied organization IDs, detail/read and mutation IDOR for each resource, nested resources, bulk operations, exports/reports, document file downloads and reviews, vendor CRUD/export, organization settings and role permissions, subscription-adjacent tenant-owned resources, background jobs/service entrypoints, and the full Organization A/B Admin/HR/Employee role matrix. Static review is not a substitute for these tests.

## Exact next steps

1. Approve or provide a dedicated isolated PostgreSQL test database (not `hrm_dev` or production), with a test-only connection URL.
2. Approve applying the repository's existing migrations to that dedicated database; no schema changes should be needed unless the test run proves otherwise.
3. Refactor E2E preflight to require and verify the dedicated test database rather than hardcoding `hrm_dev`; keep backup/manifest safety checks and reject all non-test database names.
4. Add foreign HR Manager plus requested organization-owned resource fixtures and negative API cases (list/search, detail, update/delete, nested/bulk/export) for all requested roles; ensure cleanup remains fixture-ID-only.
5. Run the full database-backed E2E matrix against the dedicated database, then rerun relevant API specs/typecheck/build and update the results here.

## Database and source changes

- No DB connection was used for test writes; no migrations, resets, or data changes were made.
- No application source files were modified for this audit because no confirmed vulnerability was established.
- This report is an audit checkpoint, not a security sign-off.
