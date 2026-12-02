# Account Blocking and Real-Time Notifications Implementation Report

Date: 2026-11-30

## Implementation summary

Implemented organization-scoped account blocking, durable account-access history, persistent notifications, authenticated Socket.IO delivery, and account/notification UI. Professional and Enterprise accounts use the same membership authorization path; neither feature is guarded by an Enterprise-only entitlement.

## Architecture discovered

- Authentication uses signed access tokens with persisted session IDs and hashed refresh tokens in Prisma `Session` rows.
- The global `JwtAuthGuard` revalidates each session and organization membership against PostgreSQL and resolves current role permissions from the database.
- Leave submission and approval/rejection run through `LeaveService`; attendance check-in writes an `AttendanceRecord` and audit record in a transaction.
- There was no live notification transport. The application shell's notification bell used mock in-memory entries.
- No employee helpdesk/HR-request model exists in the API schema. Leave submission is the existing employee request workflow available for HR notifications.

## Account access controls

- Added membership-level `ACTIVE` / `BLOCKED` status, block time, actor, and reason. This does not modify global user state, employment status, or employee history.
- Organization Admin may block/unblock HR Manager and Employee memberships. HR Manager may block/unblock Employee memberships only. Org Admin targets, self changes, non-employee HR targets for HR Manager, employee actors, inactive/cross-tenant targets, and requests without a block reason are rejected server-side.
- Since administrators cannot be blocked by either role, the last active administrator cannot be removed through this feature.
- Blocking writes an immutable action history entry and audit record in the same transaction, revokes the target's organization sessions, and disconnects their active organization notification sockets.
- Login and refresh reject blocked memberships. Authenticated HTTP requests recheck membership status. Socket sessions are authenticated from the same signed access token/cookie and persisted session, and revalidated every 15 seconds.
- Unblocking restores future login access; previously revoked sessions remain revoked and must be renewed by signing in again.

## Notifications

- Added tenant-scoped `Notification` rows with recipient, event key, type, title/message, related entity, read timestamp, and tenant/recipient/read/time indexes.
- A unique `(organizationId, recipientUserId, eventKey)` key prevents duplicate persistence. `createManyAndReturn(skipDuplicates)` emits only newly inserted notifications, after the write commits.
- Implemented events for leave submission, final leave approval, leave rejection, late check-in alert, and employee account block/unblock. Payloads avoid leave reasons, attendance evidence, payroll, medical, or other sensitive record content.
- Organization Admins and HR Managers receive relevant org events; leave outcome events also go to the applicant. The actor is excluded from org event recipients.
- Socket.IO clients join only server-resolved organization/user and session rooms. Client-supplied organization and role values are ignored. Reconnect retrieves missed items from the persisted notification API.
- The notification bell now loads persisted items, unread count, read state, and live events; it includes history navigation, empty/loading/error states, and bottom-right dismissible toasts.

## Migration and database scope

Added `20261130100000_account_access_notifications` as an additive migration. No database reset was run.

Before deploying, migration status on the guarded loopback `hrm_demo_subscriptions` database showed three older pending Professional/Enterprise catalog migrations ahead of this migration. All four pending migrations were deployed in order to that database so the running demo API could use the new schema. This also applied the pending Professional/Enterprise plan price and entitlement catalog updates present in those earlier migrations. The Enterprise Demo 2 subscription itself was not recreated. `hrm_dev` and production were not touched.

A post-migration read-only query confirmed Enterprise Demo 2 remains on the `enterprise` plan with `TRIAL` status and its monthly price assignment.

## Files changed for this feature

- API schema, migration, and dependencies: `apps/api/prisma/schema.prisma`, `apps/api/prisma/migrations/20261130100000_account_access_notifications/migration.sql`, `apps/api/package.json`, `apps/web/package.json`, `pnpm-lock.yaml`.
- API account access: `apps/api/src/account-access/**`, `apps/api/src/auth/auth.service.ts`, `apps/api/src/auth/guards/jwt-auth.guard.ts`, `apps/api/src/app.module.ts`.
- API notifications and event producers: `apps/api/src/notifications/**`, `apps/api/src/leave/leave.service.ts`, `apps/api/src/leave/leave.module.ts`, `apps/api/src/attendance/attendance.service.ts`, `apps/api/src/attendance/attendance.module.ts`.
- Frontend: `apps/web/src/components/account-access/AccountAccessPanel.tsx`, `apps/web/src/components/layout/Topbar.tsx`, `apps/web/src/components/layout/Notifications.tsx`, `apps/web/src/components/layout/AppShell.tsx`, `apps/web/src/app/settings/page.tsx`, `apps/web/src/app/settings/account-access/page.tsx`, `apps/web/src/app/employees/page.tsx`, `apps/web/src/app/notifications/page.tsx`.
- Tests: new account-access, notification-service, and notification-gateway specs; updated authentication guard/service, leave-service, and attendance-service specs.

## Verification

- Prisma schema validation succeeded during Prisma Client generation.
- API TypeScript typecheck: passed.
- Web TypeScript typecheck: passed.
- API production build: passed.
- Web production build: passed with a process-only HTTPS API placeholder because the checked-in local API URL is HTTP and production builds intentionally reject HTTP API origins. Existing lint warnings remain in unrelated files.
- Focused API tests: 7 suites, 130 tests passed. Coverage includes block authorization, cross-tenant rejection, self-block prevention, blocked login/refresh/protected API rejection, socket authentication, idempotent event persistence, read-state scoping, and existing leave/attendance workflows.
- Started the guarded API on `127.0.0.1:4001` using `hrm_demo_subscriptions`; health endpoint returned HTTP 200. Started the frontend on port 3000 and confirmed the login route returned HTTP 200 and rendered in Chrome.
- The authenticated account-management UI was not exercised in Chrome, and no block/unblock was submitted through the browser. The browser automation host was unavailable, so I used the existing native Chrome window to confirm the local login page rendered. I did not enter a demo password through a tool-visible browser action. The UI itself compiled successfully, and its authorization/business behavior was covered by API tests.

## Remaining limitations

- There is no distinct employee HR-helpdesk/request feature in the current backend. Leave submission is the available employee request event. A future HR-request model should call the same post-commit notification service.
- The generic internal notification service supports important system events, but the application currently has no system-notification producer.
- Browser interaction after authentication remains unverified. API and unit coverage do not replace a manual authenticated browser check of the account-access table, toast delivery, and navigation.
