# Production readiness audit — executive summary

**Assessment: not production ready for general customer launch.** The repository contains substantial implemented foundations and several functioning workflows, including authentication/session handling, tenant-scoped employee and attendance services, leave, recruitment, payroll, document storage, reporting, commerce order handling, and platform administration. However, the UI still exposes demo data and generic unimplemented routes, production payment and operations readiness is unverified, and API lint/build gates are not green in this environment.

This is a static repository audit plus safe local checks. No production database was contacted. No schema or source file was changed. The workspace was already dirty before the audit: `DEPLOYMENT_GUIDE.md` was modified and recovery reports/scripts were untracked; those were preserved.

## Findings by priority

| Priority | Count | Summary |
| --- | ---: | --- |
| P0 | 0 confirmed | No confirmed data-loss, tenant leakage, or auth bypass was established by this review. Full isolation proof is still outstanding. |
| P1 | 5 | Demo content in user-facing dashboards; operational credentials sent by email; payment/live billing not release-ready; missing deployment/backup observability evidence; API lint/build gate failure. |
| P2 | 10 | Generic unimplemented route, missing 2FA/notifications/calendar, in-memory login throttling, route/API version mismatch, unverified tenant isolation, incomplete frontend tests, migration/schema drift unknown, API build blocked, release operations incomplete. |
| P3 | 3 | UI/accessibility and lint-warning cleanup, readme status drift, maintenance/dead-code and extra root-level artifacts. |

Counts refer to consolidated actionable findings in `MASTER_TASK_LIST.md`; sub-observations are grouped to avoid double counting.

## Critical blockers

1. Replace hard-coded dashboard activities, approvals, events, and AI insights with tenant-backed data or clearly labeled demo mode. See `apps/web/src/components/dashboard/*` and `apps/web/src/lib/mockData.ts`.
2. Change provisioning credential delivery: `platform.service.ts` builds a temporary password and `commerce.service.ts` embeds it in an email. Use a single-use activation/reset link instead of emailing a password.
3. Do not accept customer payments until the selected provider is configured and end-to-end verified in a non-production environment. Code supports PayU verification, but `PAYMENT_PROVIDER_MODE` defaults to `sandbox`; subscriptions reject sandbox flows, and provider configuration/real settlement are not proven by repo evidence.
4. Establish and document actual Vercel/Render settings, migration release job, private durable file storage, monitoring, backup restore drills, and rollback ownership. No `vercel.json`, `render.yaml`, Dockerfile, or CI workflow was found in the tracked file inventory.
5. Make API quality gates green: API lint exits 1 (one error, 260 warnings), API production build cannot download the Prisma engine in this restricted network, and the web production build fails with `spawn EPERM`.

## Highest-risk areas

- **Customer trust/data integrity:** mock data rendered in dashboards can be mistaken for real employee events and approval work.
- **Credential handling:** provisioning welcome emails include temporary passwords in plaintext email content. Expiry and forced password rotation reduce exposure duration but do not remove the email-channel risk.
- **Billing and release operations:** the repository documents sandbox-only checkout and does not establish production provider, webhook, pricing, migration, backup, or rollback state.
- **Authorization assurance:** global JWT, tenant, permission, and subscription guards are present, and many services explicitly scope by organization. There are no dedicated multi-tenant isolation/integration tests in the supplied coverage, so the entire API cannot be certified from unit tests alone.
- **Build/release confidence:** clean production builds have not been demonstrated in this environment.

## Recommended release strategy

Keep the product in a controlled internal/staging pilot. First eliminate demo data and unsafe credential delivery, then validate tenant isolation and privileged routes with adversarial API tests, finalize payment provider behavior and webhook operations, establish production deployment/backup/monitoring procedures, and make lint/build gates pass in the actual deployment environment. Release by a limited tenant cohort with rollback and restore drills completed before broad launch.

## First fix

Replace the emailed temporary password with a short-lived, single-use activation flow. It is the clearest direct security exposure in the reviewed implementation: credential material is included in the welcome email text and HTML. This should precede customer onboarding; the current forced password-change flag does not prevent mailbox, relay, or email archive exposure.

See [MASTER_TASK_LIST.md](MASTER_TASK_LIST.md) for ordered work and acceptance criteria, and [TEST_RESULTS.md](TEST_RESULTS.md) for exact executed commands/results.
