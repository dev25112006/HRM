# Security audit

Severity reflects repository evidence and plausible impact. No secrets or secret values are included. This is a static audit; dynamic penetration testing and production configuration review were not performed.

| Severity | Finding | Evidence | Remediation |
| --- | --- | --- | --- |
| High (P1) | Provisioning emails contain temporary passwords in plaintext text and HTML. | `apps/api/src/platform/platform.service.ts:218-245,249-264` generates/resets credentials; `apps/api/src/commerce/commerce.service.ts` `sendProvisioningWelcomeEmail` constructs email containing password. | Send a short-lived, one-use activation token to set a password; remove the password from email and API output; invalidate previous tokens; add tests that email payload never contains credentials. |
| High (P1) | Rate limiting is in-memory and per process. | `apps/api/src/auth/auth.controller.ts` private `attempts` map and `rateLimit` implementation; login/reset endpoints call it. | Use shared Redis or gateway rate limits keyed by IP and normalized account; define trusted proxy handling; monitor abuse and test multi-instance behavior. |
| Medium (P2) | State-changing requests without Origin/Referer are allowed by `OriginGuard`. | `apps/api/src/common/origin.guard.ts:11-18`; CORS separately validates browser origins in `main.ts`. | Decide which server-to-server routes need unauthenticated originless access. Enforce CSRF token or strict origin policy for cookie-authenticated mutations; preserve webhook signature-based exemptions explicitly. |
| Medium (P2) | Login uses `SameSite=Lax` cookies and credentialed CORS; deployment origins, domain topology, and proxy behavior are not verified. | `apps/api/src/auth/auth.controller.ts` cookie setup; `apps/api/src/main.ts:16-37`. | Test actual Vercel/API domain arrangement, cookie `Secure`, `SameSite`, domain/path and refresh/logout semantics in staging; ensure exact production origin list. |
| Medium (P2) | Browser-facing sandbox completion and payment status routes are marked public. Service blocks sandbox completion in production, but this relies on production environment being set correctly. | `apps/api/src/commerce/commerce.controller.ts:56,76-78`; `commerce.service.ts` checks `NODE_ENV`. | Fail closed at startup when sandbox mode is enabled in production; add route-level negative tests for production config and ensure status endpoint reveals only minimal public information. |
| Medium (P2) | File upload/storage protection has no verified malware scanning or production volume access policy. | Employee CSV and document upload controllers/services; `apps/api/src/documents/document-storage.ts`; environment schema requires encryption key but not durable-volume configuration. | Add content inspection/malware scanning, safe serving headers, quarantine, per-tenant authorization and documented durable encrypted storage/backup/restore. Validate MIME from content, not just client metadata. |
| Medium (P2) | No verified broad audit-log coverage for sensitive reads/changes, nor central monitoring/alerting configuration. | Audit writes exist in selected services; no deployment monitoring configuration was found. | Define auditable event matrix, tamper-resistant retention/access, redact secrets/PII, alert on privilege, credential, payment and tenant-boundary events. |
| Low (P3) | Security posture lacks repository evidence for dependency vulnerability scanning, automated secret scanning, security headers/CSP, and frontend XSS review. | No CI workflow or security scanning config in repository inventory; `next.config.ts` disables powered-by header but no CSP configuration appears there. | Add CI dependency/secret scanning, configure CSP and other headers at Vercel/API edge, and review rich-text/HTML sinks and stored content paths. |

## Controls observed

- Global `ValidationPipe` uses whitelist, rejects non-whitelisted fields and transforms input (`apps/api/src/main.ts:39-45`).
- Global guards include Origin, JWT, tenant, permissions and subscription access (`apps/api/src/app.module.ts:47-51`).
- Access and refresh credentials are HTTP-only cookies; passwords use project password hashing helpers. Session revocation and active membership revalidation are implemented in JWT guard/auth service.
- CORS has an allowlist and production does not allow localhost by fallback (`main.ts:16-37`).
- Payment processing includes PayU callback hash/provider verification and webhook event idempotency tests; no actual provider configuration or charge was exercised.
- Prisma raw SQL observed in auth uses tagged `Prisma.sql` parameters; no unsafe string concatenation was confirmed in the reviewed critical paths.

## Tenant and authorization review

Tenant guard requires organization context for non-public/non-platform routes, and inspected employee/attendance/report services generally constrain records by `organizationId`. Platform routes are bypassed by the tenant guard but protected by explicit platform guards/permissions at controller level. This is a layered design, not proof of complete coverage: there are many controllers/services, no row-level security, and no dedicated cross-tenant API integration suite. Treat comprehensive IDOR and privilege-boundary tests as a P1 release gate.

## Secret handling

`.env.example` and `.env.production.example` are templates. The audit intentionally read variable names only for the production example and did not print secret values. No credential value is reproduced in this report. Production secret scanning was not run because network/tool availability is not established.
