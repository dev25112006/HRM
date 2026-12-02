# Deployment Readiness

Target described by repository: Next.js on Vercel, NestJS on Render, PostgreSQL on Render. No deployment was performed.

| Area | State | Required evidence/action |
|---|---|---|
| Build commands | Web build passes; API package build fails in this Windows session at Prisma DLL rename | Re-run API `pnpm build` in clean CI/Windows-safe environment after API process releases locks; verify deployed artifact contains migrations |
| Environment validation | `env.validation.ts` validates required DB/JWT and production document encryption; PayU mode requires key/salt and callback/public URL | Configure production secrets in provider dashboard; test boot with a sanitized environment and check health |
| Frontend API URL | `NEXT_PUBLIC_API_BASE_URL` documented | Set to HTTPS API URL and rebuild Vercel output |
| CORS | Exact configured origin accepted; dev localhost fallback disabled in production | Set exact frontend origin; verify preflight and credentialed requests |
| Cookies / domain | HTTP-only, Secure in production, SameSite=Lax; no configurable cookie domain | Use custom HTTPS `app` and `api` subdomains under the same registrable domain. Default Vercel/Render domains are not verified for cookie auth. Browser login/refresh/logout test required. |
| HTTPS / headers | API code now sets production HSTS and baseline headers; no deployed response check | Confirm proxy/TLS and inspect response headers after staging deploy |
| Database / migrations | Local DB only verified; migration count 19 and up to date | Verify staging/prod DB identity, backup, then deploy migrations via documented release job; no production migration executed |
| Private document storage | Encryption key required by prod validation; local path is supported | Mount durable private disk, set permissions/path, test restart/persistence and backup/restore |
| Email | HTTP relay integration exists for password reset/provisioning welcome message | Configure provider and verify delivery, failure/retry, and domain authentication |
| Payment | PayU adapter/callback hash/verification/webhook/reconciliation code and unit tests exist | Keep sandbox mode until merchant sandbox E2E succeeds; verify webhook and callback; auto-renewals/refunds not implemented |
| Health | `/health` liveness and `/health/readiness` DB/schema readiness | Configure Render health check and alert on readiness failures |
| Backups / restore | Guide describes Render backups but none are evidenced | Enable backup schedule, retention and point-in-time requirements; run restore drill |
| Monitoring | `LOG_LEVEL`; no configured Sentry/error tracking observed | Configure error reporting, redaction, alerts and retention |
| Rollback | Migration-before-instance-start guidance exists; no verified rollback runbook | Test release rollback and backward compatibility with prior schema/application |
| CI | No verified CI pipeline outcome in this audit | Require API/web build, unit tests, schema validation and migration checks on PR/release |

## Recommendation

**NOT READY FOR DEPLOYMENT.** Resolve cookie topology, provider E2E, durable storage/backup/restore, monitoring, tenant-boundary integration tests, and the current API build blocker before accepting real customer data.

## Database recovery and durable uploads addendum — 2026-11-18

| Area | Current evidence | Required before production |
|---|---|---|
| Migration history | 19 ordered SQL migration folders. Prior audit records local `hrm_dev` up to date; fresh status attempt failed before query with Prisma schema-engine `spawn EPERM`. | Revalidate status against an explicitly identified staging/production DB in working CI/provider shell; do not deploy migrations until separately reviewed/backed up |
| Constraints/indexes | Static schema: 59 models, 137 indexes, 48 composite unique, 17 field-level unique, 165 relations; actual production catalog not inspected | Confirm live FK/index/unique catalogs and plan-level pool limits |
| Pooling | No pool parameters in configured DB URL except `schema`; no app pooler setup identified | Confirm Render DB limits, API instance count and Prisma connection budget; configure a pooler/connection limit if required |
| Database backups | No app backup automation configured. Render PITR/logical-export capability depends on actual database plan/workspace | Confirm paid-plan PITR eligibility/window, configure daily encrypted offsite dumps, 35-day proposed retention and alerting |
| Restore drill | Not run; no separate disposable DB available | Restore only into a new empty isolated database and record checksum, migration/count checks and elapsed time |
| Attendance evidence | Local filesystem, raw image bytes | Configure durable private object storage or persistent disk; enable encryption/backup and verify authorized download after redeploy |
| Employee documents | Local filesystem, AES-GCM encrypted; encryption key is required | Durable private object store/persistent disk, offsite file backup and independent key escrow |
| Avatar images | URL metadata only; no binary avatar upload handler identified | Confirm third-party URL ownership and availability; no file storage exists in the app for avatars |
| File retention/consistency | DB metadata and files are not backed up together; caught transaction failures clean up, crash can leave orphans | Define versioned object retention, backup consistency and orphan reconciliation |

The detailed safe backup/restore procedure, proposed frequency/retention, encryption/access controls, RPO/RTO targets, and verification evidence are documented in `audit-report/SPRINT_PART_4_DATABASE_RECOVERY.md`. Those targets are recommendations, not configured provider guarantees.

## Final RC verification addendum — 2026-11-18

Current release checks: API production build blocked on Prisma DLL rename `EPERM`; web production build passed in a fresh isolated output directory outside the sandbox after default-output `EINVAL` and sandbox worker `spawn EPERM` failures. No Render/Vercel deployment manifests or provider-console evidence are present. `.env` has no explicit `AUTH_COOKIE_SAME_SITE`; production startup now requires it. Database SSL/pool, backup, email/PayU secrets, health-check or rollback provider settings were not verified. Browser and provider integration tests remain blocked. **NOT READY FOR DEPLOYMENT.** See final RC report for exact actions.

## Final release-candidate verification — 2026-11-18

This current pass supersedes conflicting earlier check results. API production build still fails during Prisma Client generation with Windows DLL rename `EPERM`, including an approved outside-sandbox retry. Web production build passes only when directed to a fresh isolated output directory and run outside the sandbox; default `.next-production` failed `EINVAL`, and the sandboxed isolated build failed worker spawn `EPERM`. Shared package build and API/web typechecks pass. API lint exits zero with 264 warnings; web lint exits zero with 43 warnings and reports `next lint` deprecation. Full API unit suite: 38 suites / 346 tests pass. No isolated DB integration or browser E2E ran. A fresh `pnpm audit --prod` found 9 production advisories (5 high / 4 moderate). Docker access is denied, test DB/backup preflight inputs are absent, and the configured E2E target is `hrm_dev`, not an established isolated database. Email/PayU settings are absent; no backup restore or load test occurred.

The web build initially modified `apps/web/tsconfig.json` and `apps/web/next-env.d.ts` to point at its temporary output; those generated edits were restored. No product implementation files were changed in this final verification. Source review identified an uncapped `GET /organizations` limit with eager membership/role-permission includes; measure and add a maximum before release. Metadata-only log scan found 32 short `token` and 64 short `password` assignment matches in stale `api-live.log`; values were withheld and no conclusion about actual secrets is made. An owner should inspect a sanitized copy and rotate any real credential if present. See `FINAL_RELEASE_CANDIDATE_REPORT.md` for detailed evidence, disposition and blockers. Final decision: **NOT READY FOR DEPLOYMENT**.
