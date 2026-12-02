# Login Rate-Limit Fix Report

Date: 2026-12-01

## Status

**IMPLEMENTED AND VERIFIED IN CODE**

## Root cause

`AuthController.login()` called the limiter before authentication, and the limiter incremented the counter immediately. Therefore successful logins consumed failed-attempt capacity. The limiter was also hardcoded to 10 attempts/15 minutes and keyed only by IP, which could block unrelated users behind a shared address.

## Implementation

Changed `apps/api/src/auth/auth.controller.ts`:

- Separates rate-limit checking from failed-attempt recording.
- Records a login attempt only when `AuthService.login()` raises `UnauthorizedException`.
- Clears the account/IP bucket after successful authentication.
- Uses configurable `AUTH_LOGIN_RATE_LIMIT_MAX` and `AUTH_LOGIN_RATE_LIMIT_WINDOW_MS` values, with secure defaults of 10 and 900000 ms.
- Keys credential login buckets by normalized email plus client IP.
- Uses the direct socket peer address by default.
- Accepts `X-Forwarded-For` only when the direct peer is listed in `TRUSTED_PROXY_IPS`; arbitrary forwarded headers are ignored.
- Preserves HTTP 429 with a clear failed-login message.
- Keeps demo-login and password-related limiter protection.
- Keeps the development reset endpoint limited to development mode, the exact local demo database, loopback callers, and the three allowlisted Enterprise Demo 2 identities. It now clears only the selected normalized account/IP bucket.

Changed `.env.example` to document the optional limiter and explicit trusted-proxy settings. No local credential file or secret was modified.

## Verification

- Auth controller tests: **passed**, 1 suite / 18 tests.
- Verified cases include:
  - failed attempts reach the configured limit and return HTTP 429;
  - successful authentication clears prior failed attempts;
  - successful authentication does not leave a failed-attempt bucket;
  - demo-login rate limiting remains active;
  - loopback demo reset clears only the selected account/IP bucket;
  - login validation and session/cookie behavior remain intact.
- Existing authentication, tenant, subscription, and session logic was not removed or weakened.
- The existing guarded reset endpoint was called on `http://127.0.0.1:4001` for the three allowlisted Enterprise Demo 2 identities. The admin bucket was active and cleared; the HR and employee buckets were not active. The endpoint itself enforced the local demo safety conditions.
- The repository’s full HTTP demo verification was attempted against port 4001. It progressed through authentication but stopped at the existing Employee permission-scope assertion because the demo database still lacks the pending employee-module permission rows. Temporary verification sessions were revoked by the script. This is a separate pending-permission-data blocker, not a rate-limiter failure.
- No passwords were reset or changed.

## Database and production safety

No Prisma migration, `db push`, reset, table update, migration-history edit, `hrm_dev` access, or production access was performed. The reset endpoint changes only the in-memory limiter state of the authorized local demo API process.

## Deployment note

The running API process must be restarted using the guarded local demo launcher before the patched controller is active on port 4001. Production should set `TRUSTED_PROXY_IPS` only to the exact reverse-proxy socket addresses and should retain the default finite limiter values or explicitly configure stricter values.
