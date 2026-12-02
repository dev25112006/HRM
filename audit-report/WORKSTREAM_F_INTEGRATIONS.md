# Workstream F: External Integrations

## Integration status

The repository-managed configuration does not define email relay or payment-provider variables in the root `.env`; `apps/api/.env` is absent. The API loads environment from the repository root. `apps/web/.env.local` contains only the API base URL variable (its value is intentionally omitted). No provider credentials were inspected or disclosed. Runtime-inherited provider variables were not inspected, so actual provider readiness is unverified. With no email relay configured, development uses the in-memory mailbox; PayU requires credentials before checkout. No live email, payment, or webhook call was made.

This pass also found two configuration-validation defects: a partial email relay configuration was accepted, and `PAYU_ENV=production` was accepted outside production. Both now fail validation before startup. A missing production email configuration is now rejected at startup instead of allowing password-reset requests to return the generic accepted response while email delivery is impossible.

| Area | Status | Evidence / limits |
|---|---|---|
| Email provider configuration | **BLOCKED for external delivery** | Provider URL/key not present in the root environment variable inventory. API URL and API key are now required as a pair; production requires both. Development/test retains the in-memory mailbox when neither is set. |
| Password reset email | **MOCKED PASS** | Reset token is stored hashed, included in a URL fragment, and invalidated if mail delivery fails. Existing unit tests mock provider success. No real email sent. |
| Invitation email | **NOT IMPLEMENTED / BLOCKED** | Organization invitations return an invitation token for an existing/manual flow. Platform invitation creation explicitly reports that production email delivery is not configured. No invitation delivery adapter exists in the inspected path. |
| PayU | **BLOCKED for sandbox verification** | Provider mode defaults to sandbox; the repository-managed env files contain no PayU settings. PayU adapter validates callback hash and then calls Verify Payment over HTTPS with a 10-second timeout. No sandbox account or provider request was used. |
| Payment signatures and replay handling | **MOCKED PASS** | Generic HMAC webhook timestamps/signatures and provider event uniqueness are tested. PayU callback hashes are checked, transaction details independently verified, and duplicate event/payment transitions are handled idempotently. |
| Retry / failed payment handling | **UNIT TESTED** | Provisioning outbox uses retry/backoff and dead-letter states. Payment and provisioning are distinct; failed payments do not enqueue provisioning. Email delivery failures are recorded, but there is no general automatic retry worker for email attempts. |
| Subscription lifecycle | **PARTIAL** | Renewal checkout is a user-initiated operation; automatic recurring renewal and refund processing are explicitly not implemented in `DEPLOYMENT_GUIDE.md`. Expiry/renewal-required state is evaluated by subscription lifecycle logic. |
| API readiness | **PASS (local, read-only)** | `http://127.0.0.1:4000/health` returned HTTP 200; `/health/readiness` returned HTTP 200 with `ready=true`. This confirms local API and DB/schema readiness only, not external-provider reachability. No listener was observed on port 3000. |

## Confirmed findings and fixes

1. **Half-configured email relay silently degraded.** URL and API key were independently optional, so setting only one passed startup and the development path could fall back to the in-memory mailbox. `validateEnv` now rejects either partial combination. In production, both values are required.
2. **Development could select live PayU endpoints.** The PayU adapter selects live PayU hosts when `PAYU_ENV=production`; validation did not prevent that value outside production. `validateEnv` now rejects production PayU endpoints unless `NODE_ENV=production`.
3. **Provider availability is unverified.** No relay or PayU configuration is present in the inspected repository-managed environment files, and runtime-inherited settings were not inspected. No real sandbox test could be performed. This is a configuration dependency, not a confirmed provider outage.

## Files changed

- `apps/api/src/config/env.validation.ts` — pair validation for email relay settings, production email requirement, and production PayU environment guard.
- `apps/api/src/config/env.validation.spec.ts` — regression tests for missing production email settings, partial email settings, and live PayU outside production.
- `audit-report/WORKSTREAM_F_INTEGRATIONS.md` — this report.

Existing service tests were reused; no payment/email service behavior or API contract was changed. No database schema, migration, credentials, or persistent data was changed.

## Configuration required from deployment owner

Configure these through the deployment secret manager/environment (never commit credential values):

- `EMAIL_PROVIDER_URL` and `EMAIL_PROVIDER_API_KEY` as a matched pair. Production startup now requires both. The project uses a generic HTTP email relay contract; deployment must supply an endpoint compatible with the API's JSON `{ to, subject, text, html? }` request and Bearer authorization.
- For PayU sandbox verification: `PAYMENT_PROVIDER_MODE=payu`, `PAYU_ENV=test`, sandbox `PAYU_MERCHANT_KEY` and `PAYU_MERCHANT_SALT`, `PAYU_SUCCESS_URL`, `PAYU_FAILURE_URL`, `PUBLIC_APP_URL`; configure `PAYU_WEBHOOK_URL` if provider webhook delivery is desired. Use sandbox-issued values only. `PAYMENT_WEBHOOK_SECRET` is required to use the separate generic signed-webhook endpoint.
- For production PayU activation: production `NODE_ENV`, the deployment owner's verified PayU production merchant credentials/callback URLs, HTTPS public URLs, and an explicit review of webhook delivery configuration. This pass did not enable or access production payments.

Automatic recurring billing/refunds need a separately designed provider workflow and are not available by setting credentials alone. Invitation delivery also needs an implemented email flow before production invitation emails can be considered supported.

## Tests and commands

All provider-facing tests were mocked; the PayU tests did not contact PayU and email tests did not send mail.

| Command | Exit | Result |
|---|---:|---|
| `pnpm --filter @hrm/api test -- --runInBand src/config/env.validation.spec.ts src/commerce/commerce.service.spec.ts src/commerce/payu.service.spec.ts src/commerce/payu-hash.spec.ts src/auth/password-reset.service.spec.ts` | 0 | 5 suites, 47 tests passed. |
| `pnpm --filter @hrm/api typecheck` | 0 | Passed. |
| `pnpm --filter @hrm/web typecheck` | 0 | Passed. |
| `pnpm --filter @hrm/api build` | 1 | Prisma Client generation failed with Windows `EPERM` while renaming the query engine DLL. Nest compilation was not reached by this script. |
| `pnpm --filter @hrm/web build` | 1 | Next build failed reading an existing `.next-production/diagnostics/build-diagnostics.json` path (`EINVAL`). |
| `$env:HRM_NEXT_DIST_DIR='.next-workstream-f-build'; pnpm --filter @hrm/web build` | 1 | Isolated output avoided the stale path, but Next build worker creation failed with `spawn EPERM`. |
| `curl.exe --noproxy "*" --connect-timeout 2 --max-time 3 -sS -o NUL -w "localhost:4000 health HTTP %{http_code} / connection %{errormsg}\n" http://127.0.0.1:4000/health` | 0 | Local API health returned HTTP 200. |
| `curl.exe --noproxy "*" --connect-timeout 2 --max-time 5 -sS -w "\nHTTP %{http_code}\n" http://127.0.0.1:4000/health/readiness` | 0 | Local readiness returned HTTP 200 and `ready=true`. Read-only check. |
| `PowerShell: $ports = 3000,4000; foreach ($port in $ports) { Get-NetTCPConnection -State Listen -LocalPort $port }` | n/a | Initially reported no listener; later `netstat -ano -p tcp` showed port 4000 listening. This changing local state was not treated as proof of frontend-to-provider connectivity. Port 3000 had no listener. |

The local API process responded on port 4000 while these checks ran. Process metadata inspection was denied by Windows access control; no attempt was made to terminate it. `/health/readiness` performs read-only database/schema probes; the environment identity behind the running API process was not verified. No API write, migration, database mutation, production payment endpoint, payment, or real email was invoked.

## Remaining blockers / unverified areas

- No controlled email provider credentials/recipient are configured; delivery, provider-specific status semantics, and real reset/invitation receipt are unverified.
- No PayU sandbox credentials are configured; hosted checkout, callback delivery, and sandbox reconciliation are unverified.
- Frontend port 3000 was not listening, so browser-origin integration was not exercised.
- The local health/readiness check verifies only API and database/schema readiness. It does not verify email, PayU, or webhook reachability.
- Full API/web production builds remain blocked by local Windows/OneDrive filesystem and worker permission errors described above.
- Automatic renewal, refund handling, email retry scheduling, and production platform invitation delivery remain unavailable or unverified.
