# Enterprise Employee Access and AI Chatbot Fix Report

Date: 2026-12-01

## Status

**PARTIALLY COMPLETE — BLOCKED BY DATABASE MIGRATIONS**

The frontend chatbot UI was compacted and its error handling was clarified. Backend authorization remains secure and self-scoped. Live Enterprise employee module/AI access cannot be verified because the permitted demo database is missing the tables and permission rows created by pending migrations.

## Root cause of module access failures

The employee sidebar entries are entitlement-filtered, but the backend requires the following role permissions:

- Assets: `assets.self`
- Helpdesk: `helpdesk.self`
- Training: `training.self`

The target database `hrm_demo_subscriptions` currently lacks all three permission rows and the employee-experience tables. Read-only inspection confirmed that `20261130130000_employee_experience_modules` is pending. Therefore an Enterprise employee can see an entitled navigation item but receives a backend authorization/database failure when opening it. Removing the guards would be insecure and was not done.

The employee experience migration is also the prerequisite for the module tables:

- `TrainingProgram`, `TrainingEnrollment`
- `SupportTicket`, `SupportTicketComment`, `SupportTicketAttachment`
- `HrAsset`, `HrAssetAssignment`, `AssetRequest`

## Root cause of chatbot eligibility failure

The frontend mapped every 403 response to the generic message “This assistant is available to Enterprise employees only.” The actual backend conditions are separate: authenticated employee role, active organization context, `ai.chat` permission, and Enterprise `ai-reporting` entitlement.

The demo database lacks `ai.chat` because the employee-experience migration is pending. The prepared `20261130170000_grant_hr_manager_ai_chat` migration only grants AI access to HR Managers and does not replace the employee grant in the earlier migration. The frontend now displays the backend message for 403 responses instead of masking it with the misleading Enterprise-only text.

## Changes made

Changed:

- `apps/web/src/components/employee/EnterpriseEmployeeChatbot.tsx`
  - Replaced the misleading generic 403 text with an authorization-specific message.
  - Shortened the welcome message.
  - Reduced panel width to approximately 360–370px on desktop.
  - Reduced header, composer, disclaimer, error, and quick-action spacing.
  - Changed quick actions to compact horizontally scrollable chips.
  - Limited the message area to approximately 75vh / 34rem.
  - Preserved cookies, retry behavior, provider-unavailable messaging, timestamps, loading state, confirmations, and the existing `POST /ai/chat` endpoint.

No backend guard, permission, tenant predicate, database table, migration history, or environment secret was modified in this task.

## Authorization review

Employee self-service remains enforced by:

- Global JWT/session and active-membership guards.
- Enterprise module entitlement checks.
- `training.self`, `helpdesk.self`, and `assets.self` endpoint decorators.
- Service queries deriving organization and employee profile from authenticated session identity.
- Employee ownership predicates for assets, tickets, training, and attachments.

Employees are not granted management permissions and cannot use organization-management endpoints. HR Manager and Organization Admin management permissions remain separate. Platform permissions remain isolated.

## AI behavior review

The endpoint remains `POST /ai/chat` with authenticated cookies from `apiFetch`.

- Employees are restricted to their own HR context.
- The backend does not trust employee or organization IDs from the request body or chatbot text.
- No Aadhaar, password, token, secret, or document file content is sent to the provider.
- Missing provider configuration returns the existing explicit `503 AI_PROVIDER_NOT_CONFIGURED` response.
- Provider responses are never fabricated.

## Verification performed

Passed:

```text
pnpm --filter @hrm/web typecheck
pnpm --filter @hrm/api typecheck
pnpm --filter @hrm/api exec jest src/ai/employee-ai.controller.spec.ts src/employee-experience/employee-experience.service.spec.ts src/auth/subscription-access.guard.spec.ts --runInBand
```

Results:

- Frontend TypeScript: passed.
- Backend TypeScript: passed.
- Focused API suites: 3 passed.
- Tests: 34 passed.

## Database and migration dependency

Read-only checks were restricted to:

```text
127.0.0.1:15432/hrm_demo_subscriptions, schema public
```

Pending migrations:

```text
20261130110000_public_recruitment
20261130130000_employee_experience_modules
20261130150000_asset_return_condition
20261130170000_grant_hr_manager_ai_chat
```

No migration, reset, `db push`, seed, database write, `_prisma_migrations` edit, `hrm_dev` access, production access, or environment-file modification was performed.

## Unresolved issues

- Live Enterprise employee access to `/assets`, `/helpdesk`, `/training`, and `/ai/chat` remains unverified and blocked until the pending migrations are separately authorized and applied to the verified demo database.
- Browser verification was not performed.
- The API has previously encountered Prisma Client engine download/file-lock issues before startup.

After authorized deployment, re-authenticate the Enterprise employee so session permissions refresh, then verify direct URLs, self-service API ownership, cross-employee denial, provider-unavailable behavior, and the compact desktop/mobile panel.
