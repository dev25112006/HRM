# Enterprise AI HR Assistant Architecture Audit

Date: 2026-11-30

## Existing chatbot and provider status

- Frontend: `apps/web/src/components/employee/EnterpriseEmployeeChatbot.tsx`, rendered by `AppShell` only for employees whose `planModules` include `ai-reporting`.
- Existing API route: `POST /ai/chat`, protected by the global JWT, tenant, permission, and subscription guards plus `ai.chat` and employee-role checks.
- Before this implementation, the controller always returned `503 AI_PROVIDER_NOT_CONFIGURED`; no provider SDK, provider URL, model, or backend orchestration existed.
- No AI provider variables were configured in the repository environment. Provider credentials are now backend-only optional variables: `AI_PROVIDER_URL`, `AI_PROVIDER_API_KEY`, and `AI_PROVIDER_MODEL`.

## HRM services and data sources audited

- Attendance: `AttendanceService`, `AttendanceRecord`, employee timezone from `User.timeZone`.
- Leave: `LeaveService`, `LeaveBalance`, `LeaveApplication`, `LeaveType`, and the existing leave validation/overlap/balance rules.
- Payroll: `PayrollService.findMyPayrollRecords`, finalized `PayrollPeriod` and employee-owned `PayrollRecord` data.
- Documents: employee-owned `EmployeeDocument`, `DocumentType`, and latest `DocumentVersion` metadata; file contents and storage keys are excluded.
- Training, helpdesk, and assets: existing `EmployeeExperienceService` self-service methods and tenant/employee predicates.
- Company configuration: organization settings and configured policy flags; the current schema does not contain organization policy text or a policy document index.
- Identity and security: `JwtPayload` session identity, global `JwtAuthGuard`, `TenantGuard`, `PermissionsGuard`, `SubscriptionAccessGuard`, and `ai.chat`/Enterprise entitlement checks.

## Findings

1. The application had authoritative services for all requested HR areas except an AI orchestration/provider layer.
2. Existing self-service methods already derive organization and employee identity from the authenticated user; the assistant does not accept employee IDs or organization IDs from the frontend.
3. Sensitive document files are private and encrypted through the existing document service. The assistant only returns metadata and never forwards file content or Aadhaar values.
4. Existing company settings expose configuration flags and timezone but do not provide policy prose. The assistant reports that policy text is unavailable instead of inventing rules.
5. No live demo API/frontend listener was running during this audit, so database-backed browser verification is not claimed.
