# Public Job Posting and Shareable Applications — Implementation Report

Date: 2026-11-30

## Summary

Implemented tenant-scoped public job listing, job details, share links, public applications, encrypted resume upload, HR resume download, publication lifecycle controls, and aggregate recruitment analytics. The implementation is code-complete, but the database migration has not been applied and the public application flow has not been verified end to end in a browser because the only configured database is `hrm_dev` and the API is not running. No database was changed.

## Audit findings

The before-implementation audit is in [PUBLIC_RECRUITMENT_AUDIT.md](PUBLIC_RECRUITMENT_AUDIT.md). The existing recruitment models and tenant relations were reusable. The gaps were public pages/endpoints, richer job details and expiry, guarded publish actions, safe application/resume intake, application references and attribution, and public performance reporting. The authenticated job-detail service includes candidate/application data, so it is not reused for public responses.

## Implementation

- Added `DRAFT`, `PUBLISHED`, `CLOSED`, and `ARCHIVED` publication states, public visibility, expiry, job responsibilities/requirements/qualifications/skills/employment type, and optional salary fields. Existing published openings are backfilled as published by the migration.
- Removed direct `isPublished` mutation from the job DTO. Publish, unpublish, close, and archive use permission-guarded recruitment routes; publish additionally requires an organization administrator or HR manager, an active organization, non-empty job description, and a valid `PUBLIC_APP_URL` in production.
- Added public list, sitemap, metadata, detail, analytics-event, and multipart application endpoints. Requests resolve an active organization and job by slugs only; public projections omit internal organization IDs, candidate data, and storage keys.
- Added search, department, location, employment type, and pagination filters; share URLs; canonical/Open Graph metadata; `JobPosting` JSON-LD; `/sitemap.xml`; and PeoplePilot-branded `/careers`, `/jobs/[organizationSlug]/[jobSlug]`, and application pages.
- Applications normalize email, require consent, use a honeypot and process-local rate limits, support campaign attribution, create `APPLIED` stage history transactionally, and return a unique reference number. Duplicate candidate/job applications remain protected by the existing tenant unique constraint. Existing candidate records are not overwritten by anonymous submissions. A new resume is stored against the application, encrypted through `DocumentStorage`, and removed if persistence fails. Authorized HR resume downloads remain organization-scoped and private/no-store.
- Added HR job creation/publish/share controls, aggregate public analytics, application references/source/cover letters, candidate profile information, and authorized resume download to recruitment screens.
- Added the additive migration at `apps/api/prisma/migrations/20261130110000_public_recruitment/migration.sql`.

## Runtime configuration and migration safety

- The root `.env` points to database **`hrm_dev`**. The database URL credentials were not printed.
- No API listener was present on ports 4000 or 4001 when checked. The web app’s local configuration points to port 4001.
- The migration was **not applied**. No migration reset, deploy, seed, or database write was run. `hrm_dev` and production remain untouched.
- The web dev server was started for browser inspection. The API was not started against `hrm_dev`.

## Verification

- Prisma schema validation: **passed** using the repository wrapper. Prisma Client types were regenerated with `--no-engine` because the normal Windows generator could not replace a locked query-engine DLL.
- API typecheck: **passed**.
- Web typecheck: **passed**.
- Recruitment API unit tests: **passed**, 2 suites / 10 tests, including public filtering/expiry constraints, consent, honeypot, tenant scoping, and non-overwrite behavior for existing candidate profiles.
- Web production build: **passed** with temporary build-time HTTPS placeholder origins. Existing repository lint warnings remain; no new recruitment lint errors remained.
- Actual Chrome check: `/careers` rendered the PeoplePilot careers page, but displayed “Unable to load open positions” because the API was not listening. Therefore no real public job detail, application submission, resume download, role-specific HR view, or DB-backed tenant-isolation flow was browser-verified.
- No migration status check was run against `hrm_dev`; runtime database verification is pending a dedicated non-production test database.

## Files changed

API: `apps/api/prisma/schema.prisma`, the public recruitment migration, `apps/api/src/recruitment/{dtos.ts,public-recruitment.dto.ts,public-recruitment.controller.ts,public-recruitment.service.ts,public-recruitment.service.spec.ts,recruitment.controller.ts,recruitment.module.ts,recruitment.service.ts}`, and `apps/api/src/documents/documents.module.ts`.

Web: `apps/web/src/app/careers/{page.tsx,CareersClient.tsx}`, `apps/web/src/app/jobs/[organizationSlug]/[jobSlug]/{page.tsx,JobDetailClient.tsx,apply/page.tsx}`, `apps/web/src/app/recruitment/{page.tsx,jobs/page.tsx,applications/page.tsx}`, `apps/web/src/app/sitemap.ts`, and `apps/web/src/components/layout/AppShell.tsx`.

## Remaining limitations

- Apply the migration only to an explicitly approved dedicated test/staging database, then start its API and verify public list/detail/apply, all supported resume formats, HR-only resume download, application review, analytics, incorrect/duplicate submissions, and cross-tenant access through Chrome.
- Rate limits are in-memory and per API process; multi-instance deployments need a shared limiter. The sitemap intentionally caps results at 1,000 entries per request.
- Organization public branding currently uses its name and slug; no custom public logo/brand field exists in the audited schema.
