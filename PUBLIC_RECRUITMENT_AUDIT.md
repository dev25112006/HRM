# Public Recruitment Architecture Audit

Date: 2026-11-30

## Existing recruitment data model

- `JobOpening` already belongs to an `Organization`, has a generated unique `slug`, `isPublished`, `isArchived`, `status`, `hireBy`, location, title, description, department/designation links, and relations to applications, interviews and offers. It does not have expiry/public-visibility fields, a closed/archived lifecycle enum, responsibilities, qualifications or skills fields. `status` is currently an unrestricted string.
- `Candidate` is organization-scoped, has a unique normalized-email slot per organization, resume storage metadata (`resumeUrl`, `resumeKey`, MIME and byte count), experience, skills, source and profile fields.
- `JobApplication` already links candidate, job opening and organization with composite tenant relations and a unique candidate/job constraint. It stores stage, application time, notes, recruiter, and stage history. Application source is currently represented on Candidate rather than per application.
- These existing models can support public applications. Duplicate Candidate email handling needs to accommodate a candidate applying to a second job while preventing duplicate application submissions to the same job.

## Existing API and authorization

- `RecruitmentController` exposes authenticated job, candidate, application, interview and offer endpoints under `/recruitment`.
- Job creation/update use `CreateJobOpeningDto` and `UpdateJobOpeningDto`. Job creation already accepts `isPublished`, so publication is not separated into an audited lifecycle action yet.
- `RecruitmentService` resolves tenant context from the authenticated JWT (`getOrgId`), validates department/designation relations within the tenant, normalizes candidate email on create/update, creates applications transactionally and enforces the unique candidate/job pair.
- Existing routes use granular recruitment permissions (`recruitment.manage.job-openings`, `recruitment.view.applications`, etc.) and global JWT, tenant, permission and subscription guards. New publication-management routes should keep these guards and derive organization from the session, never from public request data.
- Existing stage transitions and stage-history audit mechanisms can be reused for application review. Existing internal notes and stage operations are restricted to authorized recruitment API routes.

## Existing upload infrastructure

- Multer file routes use in-memory uploads with explicit size caps.
- `DocumentStorage` stores files encrypted with AES-256-GCM, random opaque `.enc` keys, filesystem permissions, extension/MIME checks, and PDF/JPEG/PNG signature validation. It has `save`, `read` and `remove` operations.
- This is suitable for resume storage if injected/reused carefully. Public upload must add its own stricter resume policy, rate limiting and cleanup when candidate/application persistence fails. Resume downloads should remain behind tenant-scoped HR authorization; public routes must not return storage keys or file URLs.

## Existing frontend and public routes

- Recruitment UI lives under `/recruitment` with separate candidate, application, interview and offer routes. There is no job-opening management route currently listed and no `/careers` or `/jobs/...` public page.
- `AppShell` explicitly lists public routes and strips the authenticated shell from them. New career, job-detail and application routes need to be added to this public-route policy.
- Frontend API calls use the shared `apiFetch` client and configured API base URL. Existing public API patterns are under `/public/...`; recruitment does not yet expose public endpoints.
- `PUBLIC_APP_URL` is an existing validated setting, used elsewhere to construct application links. Public job URLs should use it and fail safely when unavailable rather than emitting localhost in production.

## Organization branding and privacy

- Organization records expose a name, slug, domain, email and JSON settings. No dedicated public careers branding entity was found in the reviewed schema. Public responses should use a small projection of approved organization fields and avoid organization IDs, member data, internal recruitment notes and unrelated settings.
- Public job payloads need a strict projection. Existing authenticated `findJobOpening` returns application and candidate data, so it must not be reused as a public response.

## Implementation plan from this audit

1. Extend existing job-opening fields and add publication audit/action endpoints without replacing recruitment models.
2. Add unauthenticated, rate-limited public job list/detail/apply endpoints that resolve tenant and job exclusively by organization slug plus stable job slug.
3. Reuse Candidate, JobApplication, stage-history and encrypted DocumentStorage for public submissions, with atomic duplicate checks and upload cleanup.
4. Add public App Router routes and an HR share/publish interface in the existing recruitment area.
5. Add tenant-scoped source/analytics records or counters and expose only aggregate authorized analytics.
6. Add migration and test coverage; do not apply migrations to `hrm_dev` or production. No production or database write has been performed during this audit.

## Audit conclusion

The current recruitment schema is reusable and already has tenant-safe candidate/application relationships and encrypted document storage. The main missing pieces are public endpoints/routes, safe public resume intake and download, explicit publication/expiry lifecycle, richer public job fields, per-application source/analytics, and HR share/publish controls. No duplicate candidate/application model is warranted.
