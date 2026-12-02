# Recruitment API 500 Fix Report

Date: 2026-12-01

## Final status

**IMPLEMENTED — MIGRATION REQUIRED**

The safe code fixes and warning fixes are complete. The verified demo database is still missing the public-recruitment migration, so live GET/POST success cannot be claimed until that migration is separately authorized and applied.

## Exact root cause

The current Prisma Client/schema expects the additive public-recruitment fields on `JobOpening` and the `PublicJobEvent` table. A read-only probe against only `127.0.0.1:15432/hrm_demo_subscriptions` found:

- No public-recruitment `JobOpening` columns: `publicationStatus`, `publicVisible`, `expiresAt`, `responsibilities`, `requirements`, `qualifications`, `skills`, `employmentType`, `salaryVisible`, `salaryMinimum`, `salaryMaximum`, or `salaryCurrency`.
- No `PublicJobEvent` table.

The actual Prisma read query used by `GET /recruitment/job-openings` reproduced `PrismaClientKnownRequestError` code **P2022**. Prisma `findMany` selects the model’s scalar columns, so it references columns absent from the database. `POST /recruitment/job-openings` also writes those same migration-added columns and therefore cannot succeed against this schema version. This is a Prisma schema/database mismatch, not a missing frontend field or a reason to return fabricated data.

The required migration is `apps/api/prisma/migrations/20261130110000_public_recruitment/migration.sql`.

## Code fixes

- `apps/api/src/recruitment/dtos.ts`
  - Existing DTO transforms preserve boolean and numeric JSON/form values and validate employment type, dates, salary ranges, pagination, and filters.
- `apps/api/src/recruitment/recruitment.service.ts`
  - Existing GET path uses authenticated organization scope, bounded pagination, search/status/publication/archive filters, and organization-safe relation includes.
  - Existing POST path derives `organizationId` from the verified session, validates department/designation ownership, enforces salary ordering, applies draft defaults, and audits the authenticated actor.
- `apps/api/src/recruitment/recruitment.service.spec.ts`
  - Added GET pagination/tenant-scope coverage.
  - Added POST draft/default/organization/audit coverage.
- `apps/web/src/components/layout/Sidebar.tsx`
  - Marked the above-the-fold PeoplePilot logo as a priority image in the authenticated shell only.
- `apps/web/src/app/layout.tsx`
  - Added `data-scroll-behavior="smooth"` to the root App Router `<html>` element while preserving theme hydration behavior.

The existing recruitment module also retains its public career pages, publication lifecycle, candidate/application pipeline, encrypted resume storage, public rate limits, and role/permission guards. No bypass or fake response was added.

## Permissions and tenant isolation

- Organization Admin and HR Manager access is enforced by recruitment permission decorators and the global authentication/tenant/permission/subscription guards.
- Employees are not granted recruitment administration permissions.
- Organization identity comes from the verified JWT/session, never from request body or query input.
- Job, candidate, application, interview, offer, and resume queries constrain the authenticated organization.
- Public endpoints expose only active, published, visible, non-expired jobs and do not expose internal notes, candidate records, storage keys, or recruiter data.

## Migration compatibility and safety

The migration adds publication enums/fields, application metadata, nullable anonymous stage-history actors, and the tenant-scoped `PublicJobEvent` table. It must be applied before the current Prisma Client can serve the recruitment list/create paths. No migration was edited or applied.

The only inspected database target was `127.0.0.1:15432/hrm_demo_subscriptions`, schema `public`. No connection to `hrm_dev` or production was made. No reset, `db push`, migration-history edit, table deletion, data deletion, or environment-secret change was performed.

## Verification results

- Recruitment service tests: **passed** — 2 suites, 12 tests.
- Backend TypeScript: **passed** — `tsc -p apps/api/tsconfig.build.json --noEmit`.
- Frontend TypeScript: **passed** — `pnpm --filter @hrm/web typecheck`.
- Read-only database schema probe: **passed**, confirming the missing public-recruitment columns/table on the exact demo target.
- Read-only Prisma GET reproduction: **P2022**, confirming the schema mismatch.
- Browser/live authenticated GET/POST success: **not claimed** because the required migration is unapplied.

## Required next step

After a separately authorized backup and database-change approval, apply only the chronological pending migration chain to the guarded demo database, beginning with `20261130110000_public_recruitment`, then rerun Prisma status, API type/schema checks, authenticated Organization Admin and HR Manager GET/POST tests, employee denial tests, and browser verification. Do not deploy it to `hrm_dev` or production.
