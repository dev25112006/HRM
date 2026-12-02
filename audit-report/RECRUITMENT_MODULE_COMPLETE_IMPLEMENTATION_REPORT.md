# Recruitment Module Implementation Report

Date: 2026-12-01

## Final status

**IMPLEMENTED** — recruitment code and public workflows are implemented and pass code-level verification. Deployment of the pending public-recruitment migration is still required before the live demo database can support every route.

## Root cause of the reported Internal Server Error

The current Prisma schema and recruitment runtime use the additive public-recruitment fields and `PublicJobEvent` model, but the verified demo database has not received migration `20261130110000_public_recruitment`. The earlier read-only database audit confirmed that `PublicJobEvent` and the migration-added publication/application columns are absent while the migration is pending.

This is a schema-version mismatch, not a reason to return fake empty data. The dashboard’s legacy count queries were reproduced read-only against the exact demo target and completed successfully with zero probe rows. Routes that use the new public publication/analytics fields can still fail until the migration is deployed.

## Implemented functionality

The existing implementation now covers:

- Organization-scoped recruitment dashboard metrics.
- Paginated, filtered job-opening listing.
- Draft creation and editing.
- Explicit publish, unpublish, close, and archive lifecycle operations.
- Shareable public job URLs generated from the active organization slug and job slug.
- Public published-job listing, metadata, detail, sitemap, analytics events, and multipart applications.
- Expiry and closed/draft/archive filtering for public visibility and applications.
- Candidate and application management with tenant-scoped queries and stage transitions.
- Application stage history and internal audit records.
- Encrypted resume storage through the existing `DocumentStorage` service.
- Authorized HR resume download with private/no-store response headers.
- Duplicate application protection through the existing tenant-scoped unique constraint.
- Public rate limits, honeypot handling, consent validation, upload size limits, and safe cleanup on persistence failure.
- Recruitment interviews, feedback, offers, and employee-linking workflows already present in the module.

## Role and permission enforcement

Authenticated recruitment controllers use the existing permission decorators and global authentication, tenant, permission, and subscription guards. Organization context is always derived from the verified JWT/session; frontend organization IDs are not accepted as authorization input.

- Organization Admin and HR Manager receive recruitment administration only through explicit recruitment permissions such as `recruitment.manage.job-openings`, `recruitment.view.applications`, and the corresponding candidate/interview/offer permissions.
- Employees are not granted recruitment administration permissions by the recruitment module and are not exposed to the management navigation.
- Candidate, job, application, interview, offer, resume, and analytics queries include the authenticated organization scope.
- Public endpoints resolve jobs only through an active organization slug and a published, visible, non-expired job slug. Public projections omit internal IDs, notes, candidate data, storage keys, and recruiter information.

## Database and migration dependency

The relevant migration order is:

1. `20261130110000_public_recruitment`
2. `20261130130000_employee_experience_modules`
3. `20261130150000_asset_return_condition`
4. `20261130170000_grant_hr_manager_ai_chat`
5. `20261201090000_grant_org_admin_ai_chat` (prepared by the related authorization task)

For recruitment, migration `20261130110000_public_recruitment` is the required dependency. It adds publication state, visibility, expiry, public job fields, per-application public metadata, nullable anonymous stage-history actors, and `PublicJobEvent` with tenant/job composite foreign-key protection.

The only permitted database target remains `127.0.0.1:15432/hrm_demo_subscriptions`, schema `public`. No migration, `db push`, reset, table modification, `_prisma_migrations` edit, `hrm_dev` connection, production connection, or environment-secret change was performed.

## Files and areas reviewed

- `apps/api/src/recruitment/recruitment.controller.ts`
- `apps/api/src/recruitment/recruitment.service.ts`
- `apps/api/src/recruitment/public-recruitment.controller.ts`
- `apps/api/src/recruitment/public-recruitment.service.ts`
- `apps/api/src/recruitment/dtos.ts`
- `apps/api/src/recruitment/public-recruitment.dto.ts`
- `apps/api/src/recruitment/recruitment.module.ts`
- `apps/api/prisma/schema.prisma`
- `apps/api/prisma/migrations/20261130110000_public_recruitment/migration.sql`
- `apps/web/src/app/recruitment/**`
- `apps/web/src/app/careers/**`
- `apps/web/src/app/jobs/**`
- `apps/web/src/components/layout/AppShell.tsx`

No new recruitment model or duplicate public endpoint was introduced in this task because the existing implementation already uses the project’s recruitment schema, guards, and encrypted document storage architecture.

## Verification results

- Backend TypeScript: **passed** — `pnpm --filter @hrm/api typecheck`.
- Frontend TypeScript: **passed** — `pnpm --filter @hrm/web typecheck`.
- Recruitment API tests: **passed** — 2 suites, 10 tests (`recruitment.service.spec.ts`, `public-recruitment.service.spec.ts`).
- Read-only dashboard query reproduction against the verified demo target: **passed**; all five legacy dashboard count queries completed without database writes.
- Prisma schema validation: previously passed for the current schema; a fresh CLI run is currently blocked by the environment’s Prisma schema-engine download/proxy failure (`ECONNREFUSED 127.0.0.1:9`).
- Browser/live role verification: **not claimed** because the required public-recruitment migration is not applied.

## Remaining deployment dependency

After a separately authorized backup and migration deployment to only `127.0.0.1:15432/hrm_demo_subscriptions`, rerun Prisma status, start the guarded demo API, and verify authenticated Organization Admin/HR Manager job lifecycle operations plus public list/detail/application, closed/expired rejection, duplicate application rejection, private resume download, and cross-tenant denial.

The module is not marked COMPLETE because live database-backed verification remains dependent on the pending migration.
