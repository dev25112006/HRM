# Platform Admin Organization Visibility Fix Report

## Status

**Prepared, but the live permission repair and authenticated flow are not verified.** No subscription assignment was made, and no organization, payment, or invoice data was changed. Do not treat this report as completion.

## Root cause

The Platform Admin controller protects both `GET /platform/organizations` and `GET /platform/subscriptions` with `platform.tenants.view`. The local Enterprise Demo Super Admin bootstrap previously assigns only `platform.tenants.manage` and `platform.plans.manage`. `PlatformGuard` checks the authenticated platform role's stored permission keys, so that account cannot pass the read guard. The management UI already calls these endpoints and supplies search and pagination parameters; its organization selector requests the first 100 matches and its subscription table requests paginated results. The missing read permission explains the selector/list failure for that account.

The backend organization and subscription list services support search and pagination. The subscription list does not exclude organizations based on organization status by default, and includes the current subscription/plan information. The current page already renders the organization's subscription plan and status. No frontend change was indicated by this inspection.

## Database target and API check

- The guarded local demo API launcher validates that it uses loopback `hrm_demo_subscriptions`; the configured target was parsed without displaying credentials as `localhost/hrm_demo_subscriptions`.
- The isolated API answered an unauthenticated request to `/platform/organizations?search=enterprise-demo-2&page=1&limit=100` with **401**, confirming the route is reachable and authentication is required. This does not verify an authenticated listing.
- The ordinary root `.env` points at a different local database; it was not used for the guarded demo API request. No production endpoint was accessed.

## Subscription verification

A prior Enterprise Demo 2 provisioning verification recorded an active Enterprise monthly TRIAL with price `599900` INR minor units and the 60 employee entitlement. During this task, a fresh database verification stalled without returning results. I therefore cannot certify the current live subscription or entitlements in this run. No assignment or repricing was attempted.

## Changes prepared

- `apps/api/src/dev/bootstrap-enterprise-demo-super-admin.ts`: recognizes the exact previously bootstrapped two-permission set and defines an idempotent transactional repair that adds only `platform.tenants.view`, verifies the resulting permission allowlist, and records an audit event. It refuses unexpected permission sets and preserves the account and tenant/subscription data.
- `apps/api/src/dev/verify-enterprise-demo-2.ts`: expects the Super Admin's three permissions, including `platform.tenants.view`.

The repair did **not** execute. The bootstrap's credential-file safety check invokes `icacls.exe` through Node `spawnSync`; this workspace blocks that child process (`EPERM`), so the script stopped before database inspection or mutation. A separate read-only PowerShell inspection showed the existing credential file ACL grants full control only to the current Windows account. I did not bypass the script's safety check.

## Tests and results

- Anonymous organization-list HTTP request: **401**, as expected without authentication.
- `demo:verify:enterprise-2`: **inconclusive**; database read did not return within the command window.
- `demo:bootstrap:enterprise-2-admin`: **stopped safely** at credential ACL validation; no DB mutation.
- API typecheck: **inconclusive**; command did not return a compiler result within the command window.
- Authenticated organization/subscription listing, search, pagination, UI flow, and current trial: **not verified**.

## Remaining work

Run the guarded bootstrap/repair in a local environment where its Windows ACL check can execute and the isolated demo database is responsive. Then verify the current subscription read-only, authenticate as the local Platform Admin, exercise both list endpoints with search and pagination, and confirm the UI displays the existing Enterprise trial. Do not issue an assignment request unless that fresh verification establishes it is missing or incorrect.
