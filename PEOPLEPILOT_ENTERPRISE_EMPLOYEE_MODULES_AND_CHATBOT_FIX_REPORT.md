# PeoplePilot Enterprise Employee Modules and Chatbot Fix Report

Date: 2026-11-30

## Root causes

The employee sidebar already had route entries in the primary application shell, but the Enterprise demo entitlement module lists did not include `asset-management`, `employee-helpdesk`, or `training-development`. The sidebar correctly filters links against `/auth/me.planModules`, so all three links were hidden for Enterprise demo employees. The Professional demo module list remains unchanged and does not include them.

The chatbot API route is registered at `POST /ai/chat`, but this repository has no configured AI provider, model, or provider integration. The backend therefore intentionally returns `503 AI_PROVIDER_NOT_CONFIGURED`. The frontend previously replaced most non-success responses with a generic send failure and did not read the backend error body. That obscured the actual configuration problem.

## Implemented fixes

- Updated the Enterprise and Enterprise Demo 2 entitlement fixtures to include all three Enterprise employee modules.
- Added a `Workplace` section to the authenticated employee sidebar with:
  - `Asset Management` → `/assets`
  - `Helpdesk` → `/helpdesk`
  - `Training & Development` → `/training`
- Preserved the existing Dashboard, My Profile, Attendance, Leave, Payslips, Documents, My Reports, and Settings navigation.
- Updated chatbot error handling to parse the backend `code` and `message`, show a clear provider-not-configured message for `503`, preserve the Enterprise-only message for `403`, and surface other meaningful backend messages.
- No fabricated AI responses were added. The floating chatbot button, loading state, empty-message guard, duplicate-submit guard, and retryable failed-request UI remain in place.

## Files changed for this request

- `apps/api/src/dev/seed-subscription-demos.ts`
- `apps/api/src/dev/verify-enterprise-demo-2.ts`
- `apps/web/src/components/layout/Sidebar.tsx`
- `apps/web/src/components/employee/EnterpriseEmployeeChatbot.tsx`

The employee experience API, pages, migration, backend permission guards, tenant predicates, and subscription guard were already present in the worktree and were reused rather than replaced.

## Routes and authorization reviewed

Employee-facing routes:

- Training: `GET /training/me`, `GET /training/catalog`, `POST /training/catalog/:programId/enroll`, progress and completion-request routes under `/training/enrollments`.
- Helpdesk: `GET /helpdesk/me`, `POST /helpdesk`, `GET /helpdesk/:ticketId`, ticket comments and private attachment routes.
- Assets: `GET /assets/me`, `POST /assets/:assetId/requests`.

Management routes remain separately protected by `training.manage`, `helpdesk.manage`, and `assets.manage`. Employee queries are scoped by authenticated organization and employee profile; helpdesk ticket and attachment access additionally verifies ticket ownership for employees. The global JWT, tenant, permission, and subscription guards remain active.

The chatbot route is protected by `ai.chat`, the employee-role check, and the Enterprise `ai-reporting` subscription entitlement.

## Verification results

Passed:

- Frontend TypeScript check: `pnpm --filter @hrm/web typecheck`
- Backend TypeScript check: `pnpm --filter @hrm/api typecheck`
- Focused backend tests: 3 suites, 33 tests passed:
  - `src/employee-experience/employee-experience.service.spec.ts`
  - `src/ai/employee-ai.controller.spec.ts`
  - `src/auth/subscription-access.guard.spec.ts`
- Unit coverage confirms tenant/employee scoping, module entitlement route checks, employee-only chatbot authorization, and the unconfigured-provider response.

Not run or not verifiable in this environment:

- Live demo API/browser verification against `http://localhost:4001` and frontend verification against `http://localhost:3000`: no process was listening on ports 4001, 4000, or 3000 during verification.
- Database migration or seed execution: intentionally not run. No migration was applied, and no database was reset or modified.
- Browser console/network verification: unavailable without a running demo frontend/API and browser session.
- End-to-end authenticated asset, helpdesk, training, and chatbot submissions: not claimed because the isolated demo environment was not running.

## Remaining limitation

AI assistance will continue to report that it is unavailable until an approved AI provider and model are configured server-side. The user now receives that specific explanation instead of the generic “Could not send that message” error. Enabling real answers requires provider configuration and should be followed by authenticated demo-environment testing and rate limiting.
