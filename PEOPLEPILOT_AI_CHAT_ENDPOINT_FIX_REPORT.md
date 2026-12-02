# PeoplePilot AI Chat Endpoint Fix Report

Date: 2026-11-30

## Root cause

The source code did not contain a controller-path mismatch. The frontend requested `POST /ai/chat`, and NestJS registered the same route through `EmployeeAiController`:

```text
@Controller('ai') + @Post('chat') = POST /ai/chat
```

`AiModule` is imported by `AppModule`, so the controller is registered in the application. No global API prefix is configured in `main.ts`.

The actual Enterprise Demo mismatch was the runtime port: `apps/web/.env.local` targets `http://localhost:4001`, while `start-enterprise-demo-2-api.ts` defaulted to port `4000`. The demo launcher now defaults to `4001`, matching the frontend’s intended Enterprise Demo API target. `DEMO_API_PORT` can still explicitly select `4000` or `4001`.

## Files changed

- `apps/api/src/dev/start-enterprise-demo-2-api.ts`
  - Changed the Enterprise Demo API default port from `4000` to `4001`.
  - The launcher still refuses any database except the loopback `hrm_demo_subscriptions` database and still binds to loopback.
- `apps/api/src/ai/employee-ai.controller.spec.ts`
  - Added a route-contract test asserting controller path `ai`, method path `chat`, and HTTP method `POST`.
- `PEOPLEPILOT_AI_CHAT_ENDPOINT_FIX_REPORT.md`

No duplicate controller or duplicate endpoint was created.

## Frontend audit

File: `apps/web/src/components/employee/EnterpriseEmployeeChatbot.tsx`

- Calls `apiFetch('/ai/chat', { method: 'POST', ... })`.
- Sends JSON:

```json
{
  "question": "...",
  "confirmed": false,
  "confirmationToken": "..."
}
```

- `apiFetch` derives its origin from `NEXT_PUBLIC_API_BASE_URL`, defaults credentials to `include`, and retries a 401 once through `/auth/refresh`.
- The local web configuration points to `http://localhost:4001`, now matching the Enterprise Demo API launcher default.
- Frontend handling maps 403 to Enterprise-only messaging, 503/provider errors to provider-unavailable messaging, and otherwise displays the backend message when available.

## Backend audit

- Controller: `apps/api/src/ai/employee-ai.controller.ts`
- Route: `POST /ai/chat`
- Module: `apps/api/src/ai/ai.module.ts`
- App registration: `AiModule` is imported by `apps/api/src/app.module.ts`.
- Global prefix: none; `main.ts` does not call `setGlobalPrefix`.
- Authentication: global `JwtAuthGuard` requires a valid access token/session and revalidates user and organization membership.
- Tenant isolation: global `TenantGuard` and service queries use the authenticated `orgId`; the employee profile is resolved from authenticated `user.sub` and `user.orgId`.
- Permission: `@Permissions('ai.chat')` plus the global `PermissionsGuard`.
- Employee restriction: `EmployeeAiService.assertEmployee` requires role `employee`, an organization, and `ai.chat` permission.
- Enterprise entitlement: global `SubscriptionAccessGuard` maps `/ai/chat` to the `ai-reporting` module and checks the subscription plan/snapshot entitlement.
- Rate limiting: the service retains its existing per-user in-process limit of 20 requests per minute.

The service does not trust employee or organization IDs supplied by the browser. Attendance, leave, payroll, documents, training, helpdesk, assets, and policies are loaded from authenticated context and existing authorized services. The provider is called only after that context is assembled.

## AI provider behavior

`EmployeeAiProviderService` requires backend-only `AI_PROVIDER_URL`, `AI_PROVIDER_API_KEY`, and `AI_PROVIDER_MODEL`. If any is absent, it returns HTTP 503 with code `AI_PROVIDER_NOT_CONFIGURED`. It does not fabricate HR answers.

## Verification

Passed:

```text
pnpm --filter @hrm/api typecheck
pnpm --filter @hrm/web typecheck
pnpm --filter @hrm/api exec jest src/ai/employee-ai.controller.spec.ts src/auth/subscription-access.guard.spec.ts src/employee-experience/employee-experience.service.spec.ts --runInBand
```

Results:

- Backend TypeScript: passed.
- Frontend TypeScript: passed.
- Focused suites: 3 passed.
- Tests: 34 passed.
- Route-contract test: passed for `POST /ai/chat`.

Live API verification was attempted only with the verified Enterprise Demo configuration. The API watcher stopped before NestJS startup because Prisma Client generation attempted a blocked engine download (`ECONNREFUSED 127.0.0.1:9`); a direct generation retry then hit a Windows `EPERM` rename on the Prisma query-engine DLL. No live authenticated request, unauthorized request, Professional-plan request, or cross-employee request is therefore claimed as verified.

## Database safety

- No database reset, `db push`, migration, table change, or migration-history edit was performed.
- No `hrm_dev` or production database was modified.
- The demo launcher continues to require `hrm_demo_subscriptions` on loopback before startup.

## Remaining blockers

1. Resolve the Prisma Client engine download/file-lock issue so the API can start.
2. Start the Enterprise Demo API with `pnpm --filter @hrm/api exec ts-node src/dev/start-enterprise-demo-2-api.ts` (or the repository’s documented demo command), using the verified demo database and default port `4001`.
3. Perform live authenticated Enterprise, unauthorized, Professional-plan, and own-record checks after startup.
4. Configure an approved AI provider if live natural-language answers are required; otherwise the correct expected response is HTTP 503 `AI_PROVIDER_NOT_CONFIGURED`.
