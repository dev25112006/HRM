# All Demo Login and Credentials Fix Report

## Root cause

The configured Professional and Enterprise emails/passwords were present in the local demo environment file, but the corresponding organizations and user records did not exist in `hrm_demo_subscriptions`. The API intentionally returns the same `Invalid credentials` response for an unknown user and a wrong password, so those configured values could not authenticate.

The isolated database initially contained only Enterprise Demo Organization 2. Its three tenant users already existed, were active, and matched their protected local passwords. No Professional or first Enterprise account records were found in the authorized demo database. The Enterprise plan existed, but the Professional plan did not.

## Organizations and database

All records were created or verified only in loopback `hrm_demo_subscriptions`. No connection was made to `hrm_dev` or production.

- **Professional Demo Organization** (`people-pilot-professional-demo`): absent in the initial audit; created with three demo roles and one Professional trial.
- **Enterprise Demo Organization** (`people-pilot-enterprise-demo`): absent in the initial audit; created with three demo roles and one Enterprise trial.
- **Enterprise Demo Organization 2** (`enterprise-demo-2`): existed and was preserved. Its three users, memberships, Enterprise trial, and subscription identifiers were left intact.

The missing Professional catalog entry was created through the platform plan service with the configured demo entitlements and INR prices (₹2,699 monthly and ₹29,666 yearly). The existing Enterprise plan/prices were reused. Each organization has exactly one expected trial subscription; no second subscription was created.

## Accounts and credentials

- Six absent Professional/Enterprise accounts were provisioned with fresh cryptographically random passwords. The six password variables in the ignored local demo environment file were rotated to match.
- The three Enterprise Demo 2 credentials were preserved because their hashes already matched the existing protected credential file.
- All nine accounts have active users and memberships, correct organization-scoped roles, password hashes, and no `platform.*` tenant permissions. Employee accounts have the seven self-service permissions.
- The local master file `apps/api/ALL_DEMO_LOGIN_CREDENTIALS.md` contains credentials for all nine accounts. It is ignored by Git, is not tracked, and has a Windows ACL granting full access only to the current user. The local demo environment file is also restricted to the current user.
- No passwords or hashes are included in this report or printed by the verification scripts.

## Frontend and API

- `apps/web/.env.local` points `NEXT_PUBLIC_API_BASE_URL` to `http://localhost:4001`.
- The login form submits to `POST /auth/login` with `{ email, password, rememberMe }`; it trims the email before submission. The backend DTO accepts the same fields, and `AuthService` normalizes email with `trim().toLowerCase()` while verifying the stored password hash.
- The guarded API launcher started the API on loopback `127.0.0.1:4001` with the exact `hrm_demo_subscriptions` database. HTTP login and persisted-session checks confirmed the API was using that database.
- The existing development-only loopback lockout reset was used between verification attempts. Rate limiting remains enabled; no production behavior was changed.

## Verification

The new guarded `demo:verify:all-http-login` script read the ignored master credentials file and tested all nine accounts through the live `POST /auth/login` endpoint on port 4001. For each account it verified successful authentication, expected role and organization ID/slug, permission scope, access and refresh cookies, and a persisted organization-scoped session. It also confirmed an incorrect password returned HTTP 401. Test sessions were revoked during cleanup.

A separate read-only database audit verified each master password against its stored hash, account and membership status, absence of platform permissions, subscription plan, trial status, prices, and module entitlements. Results: **9/9 logins passed**, **9/9 incorrect passwords returned 401**, and all three organization/subscription audits passed.

API checks:

- Auth controller, auth service, and commerce service tests: **91 passed**.
- API typecheck: **passed**.
- API build: **passed**.

## Files changed

- `.gitignore`: ignores the local master credential file.
- `apps/api/package.json`: adds `demo:verify:all-http-login`.
- `apps/api/src/dev/verify-all-demo-http-login.ts`: guarded HTTP, cookie, tenant, session, and invalid-password verification for all demo accounts.
- Ignored local-only `apps/api/.env.demo-subscriptions.local`: rotates six passwords for the newly created accounts.
- Ignored local-only `apps/api/ALL_DEMO_LOGIN_CREDENTIALS.md`: stores all nine local credentials with restricted ACL.
- `ALL_DEMO_LOGIN_FIX_REPORT.md`: this report.

The demo seed script provisioned the missing organizations/accounts and sample demo records. No existing Enterprise Demo 2 account, membership, permission, or subscription was recreated or reset.

## Remaining limitation

Authentication was verified through the actual API, not through a browser UI session. The frontend environment and login implementation point to the same API on port 4001, but browser-driven navigation/dashboard verification was not performed, so this report makes no browser-login claim.
