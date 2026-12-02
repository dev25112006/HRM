# PeoplePilot Enterprise AI HR Assistant Implementation Report

Date: 2026-11-30

## Provider and configuration status

The repository did not contain an AI provider integration or configured provider credentials. A backend-only OpenAI-compatible provider adapter was added. Configure all three variables together:

- `AI_PROVIDER_URL` — provider base URL, for example `https://api.openai.com/v1`
- `AI_PROVIDER_API_KEY` — server-side secret
- `AI_PROVIDER_MODEL` — approved model name

Partial configuration is rejected. The provider remains optional so deployments without an approved provider can start and return the explicit AI-unavailable response. No `NEXT_PUBLIC_*` AI secret is used.

Without provider configuration, the backend returns `503 AI_PROVIDER_NOT_CONFIGURED` with a clear explanation. It never fabricates a response.

## New backend services and tools

- `EmployeeAiService` authenticates the employee session, applies a process-local per-user rate limit, classifies the request into an allowlisted HR category, retrieves fresh authorized data, redacts sensitive fields, handles confirmation-gated writes, and delegates natural-language generation to the provider adapter.
- `EmployeeAiProviderService` calls the configured provider only with sanitized live context. The provider never receives database access, employee credentials, document files, Aadhaar values, or private storage URLs.
- `EmployeeAiChatDto` validates message length, confirmation state, and confirmation token fields.
- Confirmation tokens are HMAC-signed with the backend JWT secret and bind the action to the authenticated user and organization. The backend revalidates the action before submission.

## Data sources and freshness

| Category | Authoritative source | Retrieval behavior |
|---|---|---|
| Attendance | `AttendanceService` / `AttendanceRecord` | Current employee-local date and timezone; fresh query per message |
| Leave | `LeaveService` / `LeaveBalance`, `LeaveApplication` | Fresh balance and application queries using existing leave rules |
| Payroll | `PayrollService.findMyPayrollRecords` | Latest finalized employee-owned records; existing payslip entitlement filtering |
| Documents | Employee document metadata tables | Fresh metadata query; no files or sensitive values |
| Training | `EmployeeExperienceService.myTraining` | Current employee enrollments |
| Helpdesk | `EmployeeExperienceService.myTickets` | Current employee tickets |
| Assets | `EmployeeExperienceService.myAssets` | Current assigned assets and own requests |
| Policies | Organization settings | Current organization configuration flags/timezone; missing policy prose is reported as unavailable |

Every successful response includes a retrieval timestamp. The UI labels category results as live data.

## Write-action workflow

The orchestration supports leave application submission when two ISO dates and an unambiguous available leave type are present, helpdesk ticket creation, and single-assigned-asset return requests when the request can be safely identified. The first request only prepares a summary and returns a signed confirmation token. The UI presents Confirm/Cancel controls. Only a subsequent request containing the matching token, authenticated session, organization, and `confirmed: true` can call the existing workflow. The result is returned only after the actual service succeeds and the action is audit logged.

Leave application submission remains governed by the existing `LeaveService` rules. Incomplete, ambiguous, or non-ISO date/type requests are not submitted and remain informational until the employee supplies the missing details.

## Security behavior

- Enterprise subscription access is enforced by the existing global `SubscriptionAccessGuard` for `/ai/chat`.
- JWT authentication, tenant membership, employee role, `ai.chat`, and employee profile resolution are enforced server-side.
- No frontend-supplied employee ID, organization ID, role, or permission is trusted.
- Existing self-service service methods enforce employee ownership and tenant isolation.
- Payslips are obtained through the existing finalized/self-only payroll path.
- Document responses include metadata only; Aadhaar values, files, storage keys, and private URLs are excluded.
- Tool selection is allowlisted; arbitrary tool names or raw SQL are not accepted.
- Invalid or mismatched confirmation tokens are rejected.
- A per-user in-process rate limit of 20 requests per minute is applied. A shared Redis/database limiter is still recommended for multi-instance production deployments.
- Provider output is treated as text and shown through React text rendering; no HTML is injected.

## UI changes

- Preserved the fixed bottom-right branded chatbot.
- Added the requested welcome message and suggested questions.
- Added timestamps and live-source labels.
- Added loading state, retry action, clear provider/network errors, responsive layout, accessible controls, and confirmation cards.

## Verification

Passed:

- `pnpm --filter @hrm/api typecheck`
- `pnpm --filter @hrm/web typecheck`
- Focused backend tests: 3 suites, 33 tests passed (`employee-ai.controller`, subscription access, and employee-experience service tests).

Not verified:

- Live provider response: no provider credentials are configured.
- Authenticated live tool retrieval, browser console/network behavior, and end-to-end writes: no demo API/frontend process was listening on ports 4001/4000/3000 during implementation.
- Cross-tenant behavior against real records: covered by existing service predicates and focused unit coverage, but not live-tested in this session.

No migration, database reset, `hrm_dev` modification, or production change was performed.

## Remaining blockers

1. Configure and approve an AI provider/model in the isolated demo environment.
2. Start the isolated demo API on port 4001 and frontend on port 3000.
3. Run authenticated browser/API verification with real demo records.
4. Add a structured leave-action confirmation flow for natural-language date and leave-type collection.
5. Replace the process-local rate limiter with shared infrastructure before horizontally scaled production deployment.
