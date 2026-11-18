# Manual Customer Onboarding Execution Report

**Execution date:** 2026-11-18  
**Workspace:** `C:\Users\akash\OneDrive\Desktop\HRM software`

## Outcome

Paid customer primary-admin onboarding uses manual Platform Admin provisioning. A verified PayU payment is required before the platform can create the customer account. Payment verification creates a pending organization, its tenant subscription, and a provisioning request, but no user or customer activation invitation. The organization remains `PENDING_PROVISIONING` until a Platform Admin creates its primary Organization Admin account.

There is no public customer self-registration: `POST /auth/register` returns `410 PAID_CHECKOUT_REQUIRED`. Organization invitations reject the `org_admin` role, and the account activation service rejects an `org_admin` invitation token with `PRIMARY_ADMIN_REQUIRES_MANUAL_PROVISIONING`.

## Manual provisioning flow

- Platform Admins with `platform.tenants.manage` can access `GET /platform/provisioning/pending`, create an account with `POST /platform/provisioning/:orderId/create-admin`, and retry credential delivery with `POST /platform/provisioning/:orderId/resend-credentials`.
- The form collects organization name and email, admin full name and login email, optional temporary password, assigned subscription plan, and final organization status. The existing user schema has no username field, so login uses email.
- The service rechecks verified payment, pending organization state, and whether a primary admin already exists inside a serializable transaction. It checks admin and organization email duplicates case-insensitively, creates the organization membership using its organization-scoped `org_admin` role, updates the organization and subscription, links the primary admin to the provisioning record, and writes audit events.
- Passwords are salted/hashed using the existing `hashPassword` implementation. A generated temporary password is used when the admin does not supply one. The stored credential expires after 24 hours, and `mustChangePassword` blocks protected API access until first-login password change succeeds. Password reset/reissue revokes existing sessions. The first-login password change clears the expiry and records an audit event without storing the password in audit history.
- The welcome email is sent only after the account transaction commits. API responses and audit/email-attempt records do not include the temporary password. On delivery failure, the account remains; Platform Admin can retry. Retry resets the same admin's password and expiry, revokes its sessions, and does not create another account.

## Email integration

The welcome message uses the existing `EMAIL_PROVIDER_URL` and `EMAIL_PROVIDER_API_KEY` HTTP relay, with `PUBLIC_APP_URL` for the sign-in link and optional `SUPPORT_EMAIL`. It contains MYR HRM branding, organization name, login email, temporary password, login URL, the 24-hour expiry, and mandatory password-change instructions.

Each delivery attempt is recorded as `SENT`, `FAILED`, or `DEVELOPMENT_CAPTURED`; the Platform Admin view displays the latest attempt. `DEVELOPMENT_CAPTURED` means captured only in the in-memory development mailbox. In production, a successful HTTP provider response is reported as provider-accepted, not proof of inbox delivery. The provider was not configured or contacted in this execution; tests use a mocked `fetch` response, so real email delivery is **not verified**.

## Invitation scope and preservation

Customer primary-admin invitation/activation is disabled. The generic `/activate` page and organization invitation records remain because HR-created employees and other organization staff use that existing flow; activation explicitly refuses the `org_admin` role. Platform-admin invitations remain a separate platform-user workflow. These records and APIs were not removed because doing so would break existing HR and platform administration features.

No invitation schema/table cleanup was made. The additive migration `apps/api/prisma/migrations/20261117180000_manual_customer_provisioning/migration.sql` already adds the pending organization status, `User.mustChangePassword`, credential expiry, primary-admin relation, and order relation. The migration was **not applied**. No organization, subscription, payment, or customer record was written by this execution.

## Checks executed

- Focused tests: provisioning, platform service, staff invitation activation, auth controller, commerce email delivery, and employee service suites passed (6 suites, 84 tests). An earlier focused run exposed an incomplete test fixture; it was corrected before this passing run.
- Full API Jest suite: 34 suites and 305 tests passed (final rerun).
- `pnpm --filter @hrm/api typecheck`: passed.
- `pnpm --filter @hrm/api build`: Prisma Client regeneration failed twice with Windows `EPERM` while renaming the query engine DLL, including an elevated retry. `pnpm --filter @hrm/api exec nest build` passed, compiling the API without regenerating the locked engine. Prisma schema validation passed, and Prisma Client generation had succeeded earlier in this execution.
- `pnpm --filter @hrm/web typecheck`: passed.
- Isolated `pnpm --filter @hrm/web build`: passed and generated 61 static pages. Next needed elevated worker process permission after a sandbox `spawn EPERM`; existing lint warnings remain (unused values, `<img>`, hook dependencies).
- `pnpm --filter @hrm/api prisma:validate`: passed.
- No live PayU transaction, real provider email, browser workflow, database migration, or persistent PostgreSQL integration test was run.

## Remaining requirements

- Apply the reviewed additive migrations through the deployment process after backup and verify against an isolated PostgreSQL database.
- Perform two-tenant/API and browser tests for payment verification, pending account visibility, manual admin creation, first-login redirect, email failure/retry, and tenant isolation.
- Configure the production email relay and verify delivery to a test mailbox. Keep account creation in manual Platform Admin control.
- Verify PayU callbacks with merchant test credentials before enabling live mode.
