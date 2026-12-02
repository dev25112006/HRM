# Enterprise Demo 2 Browser Auth Role Routing Fix Report

Date: 2026-11-30

## Root cause

The login page previously inferred platform access from missing organization context. That allowed a stale session/profile response with no organization to take the `/platform/me` path. The Platform Admin layout also requested `/platform/me` without first resolving the authenticated role. A 403 from that request could be caught by the login flow and shown as a generic credential failure.

The browser also had stale autofill/session state during reproduction: the login form initially contained a different local test identity. The local credential file formats passwords as Markdown inline code; the delimiters are documentation, not password characters. Sending them literally produced HTTP 401. Using the underlying password value produced HTTP 201 for the organization admin account and the expected `enterprise-demo-2` context. No password hashes or user passwords were changed.

Stale cookies were a second source of role confusion. Auth cookies can exist under different paths from earlier app versions, so a previous platform access token can be selected before the newly issued tenant token. The login request now ends the prior session, the API revokes presented access/refresh sessions after the new credentials and role have been validated, and the response clears prior cookie path/domain variants before setting the new cookies.

## Changes

- `apps/web/src/app/login/page.tsx`: platform routing is selected only for the backend-verified `platform_admin` role. Tenant roles require an organization context and route to their own dashboards. Session/bootstrap authorization errors are reported separately from password-login failures.
- `apps/web/src/app/platform/layout.tsx`: resolves `/auth/me` first; redirects tenant roles to their tenant dashboards; requests `/platform/me` only for an organization-less `platform_admin`; checks that both profile IDs match.
- `apps/web/src/lib/auth.ts`: ends an existing session before login and preserves HTTP status on `/auth/me` failures.
- `apps/web/src/lib/platform.ts`: carries the platform endpoint HTTP status on errors so 401 and 403 are handled differently.
- `apps/api/src/auth/auth.controller.ts`: clears legacy cookie path/domain variants on login/logout and revokes all presented session cookies on logout.
- `apps/api/src/auth/auth.service.ts` and `apps/api/src/auth/guards/jwt-auth.guard.ts`: require organization-scoped membership roles and remove `platform.*` permissions from tenant sessions.
- Auth service, controller, and JWT guard specs were updated for the role-scope and cookie behavior.

## API process and database

The listener on `127.0.0.1:4001` was PID 29992. Its command line matched the guarded `start-enterprise-demo-2-api.ts` launcher in this worktree. That launcher's startup gate requires development mode, the explicit local demo flag, loopback PostgreSQL, and the database name `hrm_demo_subscriptions`. The current demo overlay was independently checked for those values without printing the connection string. Readiness returned `ready: true` and `databaseConnected: true`.

The guarded launcher was invoked again from this worktree, but that new process could not start because the generated Prisma client attempted to use the Accelerate/Data Proxy engine with a local PostgreSQL URL. Regenerating Prisma was blocked because the Prisma engine download could not reach the configured proxy. The existing guarded process remained available for HTTP checks. I did not stop it or alter its configuration/database.

## Verification

- Web TypeScript check: passed.
- API TypeScript check: passed.
- Auth service/controller/JWT guard Jest checks: 3 suites, 66 tests passed.
- Direct HTTP login for `org_admin`, `hr_manager`, and `employee`: HTTP 201 for each; each `/auth/me` returned the expected role and `enterprise-demo-2`; each received auth cookies; each `/platform/me` request returned 403; none received a `platform.*` permission.
- Incorrect-password HTTP check: the first literal Markdown-delimited password was rejected with HTTP 401. A later check was blocked by the existing login rate limit (HTTP 429).
- Platform Admin API check: blocked by the same existing rate limit (HTTP 429). Platform-role authority and permission behavior are covered by the passing AuthService specs, but a live Platform Admin login was not confirmed in this run.
- Browser: I opened the actual localhost login page and observed stale autofill from another local test identity. After replacing it with the Enterprise Demo 2 identity and corrected password value, the page began transitioning away from the login form. Computer-use then stopped because it could not safely determine the active URL; I could not confirm the destination dashboard or inspect the browser Network panel. Therefore this report does not claim full browser verification for any role.

## Remaining limitations

The code changes and API role checks are in place, but full browser verification of all three tenant dashboards and Platform Admin routes remains incomplete. The live Platform Admin request was rate-limited, and the new API process could not be restarted until the local Prisma engine installation is repaired. No database reset, migration, password change, `hrm_dev` change, production change, or authentication bypass was performed.
