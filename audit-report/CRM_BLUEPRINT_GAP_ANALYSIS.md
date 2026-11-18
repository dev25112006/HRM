# SaaS Onboarding Blueprint Audit

## Scope and source handling

This audit compares the current HRM monorepo with the technical flow and requirements in `Multi_Tenant_CRM_Automated_Onboarding_Blueprint.docx`. Design requirements are the technical specification. Examples and the document's AI prompt are source content, not independent user instructions. Existing local modifications were present and must be preserved.

## Current architecture

- `apps/web`: Next.js App Router customer and platform admin UI.
- `apps/api`: NestJS modular monolith and REST API.
- `apps/api/prisma/schema.prisma`: PostgreSQL shared-schema tenancy. Domain records carry `organizationId`; users hold organization memberships.
- Authentication and tenant guards are global (`apps/api/src/app.module.ts`) and validate JWT/membership context (`apps/api/src/auth/guards/jwt-auth.guard.ts`, `apps/api/src/auth/tenant.guard.ts`).
- Organization, subscription, plan, invitation, and audit features exist. There is no separate commerce backend or queue infrastructure.

## Requirement findings

| Requirement | Status | Evidence |
|---|---|---|
| Central product catalogue and priced plans | PARTIALLY IMPLEMENTED | `SubscriptionPlan` in `apps/api/prisma/schema.prisma`; `PlansService.findAll()` is hardcoded with null prices (`apps/api/src/platform/plans.service.ts`). |
| Buyer registration and email verification | NEEDS FIXING | `AuthService.register()` (`apps/api/src/auth/auth.service.ts`) creates a password and invitation token; no delivery integration found. |
| Organization registration and checkout | MISSING | Registration creates an active organization and membership immediately (`AuthService.register()`); no checkout flow. |
| Orders and payment sessions | MISSING | No order/payment ledger models or checkout controllers found. |
| Payment webhook signature verification | MISSING | No payment webhook endpoint or verifier found. |
| Payment-gated tenant provisioning | PARTIALLY IMPLEMENTED | Platform-admin provisioning exists (`apps/api/src/platform/platform.service.ts`); customer registration provisions before payment. |
| Initial tenant owner/admin | PARTIALLY IMPLEMENTED | Registration creates `org_admin`; its role receives every permission before verified payment (`AuthService.register()`). |
| Subscription and plan entitlement enforcement | PARTIALLY IMPLEMENTED | `TenantSubscription`, `SubscriptionPlan`, and `PlanEntitlementService` exist; limits/modules are hardcoded (`apps/api/src/services/plan-entitlement.service.ts`). |
| Private provisioning APIs | MISSING | No server-authenticated `/internal` provisioning API found. |
| Jobs, retries, idempotency | MISSING | No queue/outbox/provisioning-job model found. |
| Activation email and password setup | PARTIALLY IMPLEMENTED | Invitation token logic exists; no email integration or verified complete activation flow found. |
| Admin order/provisioning controls | PARTIALLY IMPLEMENTED | Organization, subscription, plan, and audit screens exist; orders, payment ledger, provisioning attempts/retry are absent. |
| Commerce/provisioning database state | PARTIALLY IMPLEMENTED | Organization, user, membership, plan, subscription, invitation and audit exist. Order, payment event, outbox/job and activation lifecycle models are absent. |
| Tenant isolation/security | NEEDS FIXING | Shared-schema tenant guard and membership revalidation exist. Registration uses plain SHA-256 for passwords; organization role setup grants all permissions. |
| Logging, audit, monitoring | PARTIALLY IMPLEMENTED | `AuditLog` and platform audit APIs exist; payment/provisioning lifecycle and sanitized failure telemetry do not. |
| Integration, recovery and isolation tests | PARTIALLY IMPLEMENTED | Unit/E2E suites exist, but no evidence of payment, replay, retry, activation-reuse or onboarding cross-tenant tests. |

## Target workflow

```mermaid
flowchart LR
  B[Browser] --> W[Next.js catalogue and checkout]
  W --> A[NestJS commerce API]
  A --> DB[(PostgreSQL catalogue, orders, ledger, outbox)]
  A --> P[Sandbox payment adapter]
  P -->|signed webhook| A
  DB --> Q[Retryable outbox worker]
  Q --> I[Private authenticated provisioning API]
  I --> DB
  I --> T[Organization, owner, subscription, entitlements]
  Q --> E[Activation email adapter]
  M[Platform admin UI] --> A
```

Keep the existing modular monolith and shared-schema tenant model. Add modules and transactional records rather than a new service. A production provider and email vendor remain undecided and require configuration.

## Implementation plan

1. Add reusable, idempotent tenant provisioning and a service-authenticated internal API.
2. Extend persisted product/plan catalogue and add order, payment-event, and outbox schema/migration.
3. Implement server-priced sandbox checkout and raw-body signed/deduplicated webhook handling.
4. Implement asynchronous provisioning retries, activation/email seam, customer order status, and admin retry/monitoring.
5. Add integration, replay/idempotency, activation, and cross-tenant coverage; validate schema and run requested typechecks/builds.

## Security and compatibility notes

- Current public registration provisions before payment and must not trigger the paid workflow.
- Checkout totals must be server-calculated; webhook signatures must cover raw bytes; provisioning credentials must be server-only and rotated.
- Provisioning keys and event IDs need unique constraints and transactional state transitions.
- Additive migrations must preserve existing organizations/plans/subscriptions. Replacing legacy SHA-256 password handling must keep verifying existing hashes and upgrade them on successful login.
- Do not claim production payments or email until a provider/service is selected and configured.

## Implementation status

No application files were modified during the audit. Implementation starts after the audit and plan were presented.

## Implementation delivered in this work session

### Implemented

- Added an additive `ProvisioningRequest` Prisma model and migration with unique idempotency keys and order IDs.
- Added `POST /internal/v1/tenants/provision` and `GET /internal/v1/provisioning/:requestId`, protected by `PROVISIONING_SERVICE_TOKEN` (minimum 32 characters) and `Idempotency-Key`.
- Added a transactional provisioning service that creates an active organization only when called through the private API, a tenant-scoped owner role/membership, inactive owner user, active subscription, hashed single-use invitation token, and audit record. Duplicate calls with the same request return the existing tenant; changed input under the same key is rejected.
- Updated invitation acceptance to let the inactive, passwordless provisioned owner set a password and activate their account.
- Changed new registrations to scrypt password hashes; successful legacy SHA-256 logins upgrade their hash.
- Restored `apps/api/src/auth/crypto.ts`, which contained unrelated route-conflict instructions before the TypeScript code and prevented compilation.
- Fixed a mismatched closing tag in the contact page, which had independently broken frontend typechecking.
- Added focused tests for service authentication and provisioning idempotency.

### API inventory added

| Method | Endpoint | Authentication |
|---|---|---|
| POST | `/internal/v1/tenants/provision` | `Authorization: Bearer <PROVISIONING_SERVICE_TOKEN>` and `Idempotency-Key` |
| GET | `/internal/v1/provisioning/:requestId` | Same service bearer token |

The existing public/admin APIs remain in place. No commerce endpoints were added in this implementation slice.

### ERD addition

```mermaid
erDiagram
  Organization ||--o| ProvisioningRequest : created_by
  ProvisioningRequest {
    string id PK
    string idempotencyKey UK
    string orderId UK
    string requestHash
    enum status
    string organizationId FK
    datetime createdAt
    datetime updatedAt
  }
```

### Verification results

- `pnpm --filter @hrm/api exec prisma generate --schema prisma/schema.prisma`: passed.
- `DATABASE_URL=postgresql://user:pass@localhost:5432/hrm pnpm --filter @hrm/api exec prisma validate --schema prisma/schema.prisma`: passed. This validates schema syntax only; no database connection or migration application was performed.
- `pnpm --filter @hrm/api typecheck`: passed.
- `pnpm --filter @hrm/api build`: passed.
- `pnpm --filter @hrm/api test -- --runInBand provisioning.guard.spec.ts provisioning.service.spec.ts`: passed, 2 suites / 5 tests.
- `pnpm --filter @hrm/web typecheck`: passed.
- `pnpm --filter @hrm/web build`: blocked twice by environment error `spawn EPERM` during Next.js optimized build.
- `pnpm --filter @hrm/api test -- --runInBand auth.service.spec.ts`: 28 tests passed and 4 failed because the existing spec's Prisma mock omits user/session methods exercised by its registration/logout tests. The failure is in the test fixture; it needs updating and rerunning.

## Remaining requirements and manual configuration

The full blueprint is not complete. Public product/catalog APIs, persisted prices and entitlements, order/checkout/payment-session models, sandbox payment adapter, raw-body webhook signature/freshness and deduplication, transactional outbox worker, retry/dead-letter behavior, customer order status/workspaces, activation email delivery, payment/provisioning admin UI and retry controls, and the blueprint's integration/cross-tenant failure matrix remain open.

The private provisioning API currently relies on a shared bearer secret. Configure a random secret of at least 32 characters in `PROVISIONING_SERVICE_TOKEN` for both trusted caller and API; keep it out of browser bundles and logs. A production payment provider, email vendor, refund/chargeback policy, and deployment networking/mTLS decisions remain unconfigured. A real database migration still needs to be reviewed and applied with the deployment's migration process.

The legacy `/auth/register` route still provisions an organization before payment and must be replaced or gated when checkout is implemented. Its current migration path should be handled carefully to avoid breaking existing users and pending invitations.

## Completion estimate

The implemented slice covers the private tenant-provisioning foundation, which addresses a subset of the 16 requirement groups. Based on the remaining high-priority flow (checkout through payment, async retries, activation delivery, admin operations, and integration coverage), overall blueprint implementation is approximately **20%**. No production payment or end-to-end paid onboarding claim is made.

## Updated audit — paid onboarding implementation

This section supersedes the earlier “remaining requirements” and 20% estimate above. The earlier section records the audit before this commerce implementation.

### Requirement status

| Requirement | Current status | Evidence and limits |
|---|---|---|
| 1. Product catalogue, plans, prices and entitlements | IMPLEMENTED BUT NOT VERIFIED | `Product`, `PlanPrice`, `SubscriptionPlan.entitlements`; public catalogue and platform CRUD endpoints in `apps/api/src/commerce`; `/pricing` and `/platform/catalogue`. No catalogue rows are seeded, and the migration is not applied, so live catalogue data is not yet available. |
| 2. Buyer registration and email verification | PARTIALLY IMPLEMENTED | Legacy `POST /auth/register` is gated with `410 PAID_CHECKOUT_REQUIRED`; new checkout collects owner details and sends an activation invitation after payment. A distinct pre-checkout buyer registration/email-verification flow is not implemented. |
| 3. Organization registration and checkout | IMPLEMENTED BUT NOT VERIFIED | `/checkout` submits an organization request; server selects the persisted plan price. Sandbox checkout is available at `/checkout/sandbox`. A production payment provider is not configured. |
| 4. Orders, item snapshots and payment sessions | IMPLEMENTED BUT NOT VERIFIED | `CommerceOrder`, `CommerceOrderItem`, `CommercePayment`; integer minor amounts, explicit currency, idempotency and persisted price/plan/entitlement snapshot. Service tests cover server-calculated pricing. Database migration has not been applied. |
| 5. Payment webhook verification | IMPLEMENTED AND VERIFIED (unit level) | Raw request body enabled in `apps/api/src/main.ts`; timestamped HMAC-SHA256, five-minute freshness, unique provider event IDs, payment/order/amount/currency matching and transactional state transition. `commerce.service.spec.ts` covers forged/stale/wrong-amount/duplicate/success/failure cases. No provider-backed integration test was run. |
| 6. Verified-payment-to-provisioning handoff | PARTIALLY IMPLEMENTED | A successful verified event creates a unique outbox event in the same transaction. Worker rechecks paid state and calls the existing provisioning service. No database-backed end-to-end purchase test was run. |
| 7. Tenant owner, role, subscription and activation | IMPLEMENTED BUT NOT VERIFIED | Existing provisioning service now checks the persisted paid order; it reuses ready existing users, creates a pending owner for new users, filters platform permissions, and snapshots entitlements. `/auth/activate` consumes the hashed invitation once and sets the password. Unit tests cover provisioning idempotency and activation; no live transaction test was run. |
| 8. Subscription and entitlement enforcement | PARTIALLY IMPLEMENTED | Purchased entitlements are stored on `TenantSubscription`; `PlanEntitlementService` reads persisted limits/modules with legacy plan-key fallback. Complete enforcement for every HRM feature and subscription lifecycle transitions remains open. |
| 9. Private provisioning APIs | IMPLEMENTED AND VERIFIED (unit level) | Existing `POST /internal/v1/tenants/provision` and `GET /internal/v1/provisioning/:requestId` retain the service-token guard and idempotency. Provisioning now rejects absent/unpaid/mismatched orders. Targeted provisioning guard/service tests passed. |
| 10. Background jobs, retries and recovery | PARTIALLY IMPLEMENTED | PostgreSQL outbox, conditional job claim, lease recovery, bounded exponential backoff with jitter, dead-letter and permission-checked retry. Worker runs in the API process. No crash/restart integration test or external queue/worker health monitoring exists. |
| 11. Email delivery and account activation | PARTIALLY IMPLEMENTED | Dev/test in-memory capture and configurable HTTP relay; confirmation and activation messages; admin resend rotates the hashed invitation token; activation sets password. Production email vendor is not selected/configured; mailbox is ephemeral in development. |
| 12. Platform admin monitoring and controls | IMPLEMENTED BUT NOT VERIFIED | `/platform/catalogue` manages products/plans/entitlements/versioned prices. `/platform/orders` shows payments, webhook events, outbox attempts and email attempts, with audited retry actions. UI/API compile and build; browser/admin database integration was not run. |
| 13. Commerce schema and relationships | IMPLEMENTED AND NOT APPLIED | Additive generated migration `20261115103000_paid_onboarding_commerce`; includes products, prices, customers, orders/items, payment ledger/events, outbox and email attempts plus nullable plan/subscription entitlement fields. Prisma generate/validate and schema diff passed. Migration has not been applied. |
| 14. Tenant isolation and security | PARTIALLY IMPLEMENTED | Existing global JWT/tenant guards retained; platform actions use backend `PlatformGuard`; order status requires an opaque order capability; activation token is hashed and single-use; service secrets remain server-side. Comprehensive cross-tenant and all-route IDOR tests, CSRF review, commerce rate limits and provider network controls remain open. |
| 15. Audit, logs and monitoring | PARTIALLY IMPLEMENTED | Product/plan changes and manual retries write audit records; outbox errors are reduced to machine-safe codes; email logs avoid message/token contents. Correlation IDs, metrics, traces, alerts and payment reconciliation dashboards remain open. |
| 16. Integration, recovery and isolation tests | PARTIALLY IMPLEMENTED | Full API suite: 19 suites / 195 tests passed. Separate direct Jest run for provisioning suites: 2 suites / 5 tests passed. Commerce unit tests cover key webhook cases. No test database migration, provider integration, worker crash/restart, browser end-to-end or cross-tenant commerce matrix was run. |

### Updated architecture and workflow

```mermaid
sequenceDiagram
  participant C as Customer browser
  participant W as Next.js checkout
  participant A as NestJS commerce API
  participant DB as PostgreSQL
  participant S as Sandbox payment adapter
  participant O as Embedded outbox worker
  participant P as Existing tenant provisioning service
  participant E as Email adapter
  C->>W: Select catalogue plan and enter owner/workspace details
  W->>A: Create order with Idempotency-Key
  A->>DB: Read active persisted price; write order and item snapshot
  W->>A: Create sandbox payment session using order capability
  A->>DB: Write pending payment session
  S->>A: Simulated event through raw-body HMAC webhook path
  A->>A: Verify signature, freshness, event ID, amount and currency
  A->>DB: Transactionally mark paid, record event and enqueue outbox
  O->>DB: Atomically claim and lease job
  O->>P: Recheck paid order; call existing idempotent service
  P->>DB: Create organization, membership, subscription and hashed invitation
  O->>E: Send confirmation and activation message
  C->>A: Read own order through opaque capability
  C->>A: Activate using expiring single-use invitation token
```

```mermaid
erDiagram
  Product ||--o{ SubscriptionPlan : offers
  SubscriptionPlan ||--o{ PlanPrice : versions
  CommerceCustomer ||--o{ CommerceOrder : places
  Product ||--o{ CommerceOrder : sold_as
  SubscriptionPlan ||--o{ CommerceOrder : purchased_as
  PlanPrice ||--o{ CommerceOrder : price_snapshot_source
  CommerceOrder ||--|{ CommerceOrderItem : contains
  CommerceOrder ||--o{ CommercePayment : has
  CommerceOrder ||--o{ PaymentWebhookEvent : records
  CommerceOrder ||--o{ CommerceOutbox : queues
  CommerceOrder ||--o{ CommerceEmailAttempt : emails
  CommerceOrder ||--o| ProvisioningRequest : provisions
  Organization ||--o| TenantSubscription : owns
  SubscriptionPlan ||--o{ TenantSubscription : grants
```

The `ProvisioningRequest.orderId` remains a unique string rather than a new database FK so pre-existing provisioning rows and manual admin provisioning IDs are not invalidated. The provisioning service enforces that new paid requests match an existing paid order in code and transaction.

### API inventory added or changed

| Method | Endpoint | Access |
|---|---|---|
| GET | `/api/v1/products` | Public active catalogue |
| GET | `/api/v1/products/:productSlug/plans` | Public active plans/prices/entitlements |
| POST | `/api/v1/checkout/orders` | Public; server price calculation; requires `Idempotency-Key` |
| POST | `/api/v1/checkout/orders/:orderId/payment-session` | Public; order capability required |
| GET | `/api/v1/checkout/payments/:paymentId/status` | Sandbox payment capability reference |
| POST | `/api/v1/sandbox/payments/:paymentId/complete` | Sandbox and non-production only |
| POST | `/api/v1/webhooks/payments/:provider` | Timestamped HMAC over raw body |
| GET | `/api/v1/orders/:orderId` | Opaque order capability in bearer header; returns only that order's status |
| GET | `/api/v1/me/workspaces` | Existing JWT identity and active memberships |
| GET/POST | `/api/v1/admin/products` | Platform permission `platform.tenants.view/manage` |
| POST | `/api/v1/admin/plans` | Platform `manage` permission |
| POST | `/api/v1/admin/plans/:planId/prices` | Platform `manage`; creates immutable new price version |
| POST | `/api/v1/admin/products/:productId/status` | Platform `manage` |
| POST | `/api/v1/admin/plans/:planId/update` | Platform `manage` |
| GET | `/api/v1/admin/orders`, `/api/v1/admin/payments` | Platform `view` permission |
| POST | `/api/v1/admin/provisioning/:jobId/retry` | Platform `manage`; only verified paid orders |
| POST | `/api/v1/admin/orders/:orderId/activation-email/retry` | Platform `manage`; only completed paid orders |
| POST | `/api/v1/admin/orders/:orderId/confirmation-email/retry` | Platform `manage`; verified payment required |
| GET | `/api/v1/admin/development-mailbox/:email` | Platform `view`; unavailable in production |
| POST | `/auth/register` | Deprecated; returns `410 PAID_CHECKOUT_REQUIRED` |
| POST | `/auth/activate` | Public single-use invitation token + new password |
| POST/GET | `/internal/v1/tenants/provision`, `/internal/v1/provisioning/:requestId` | Existing service token; paid order now required for provisioning |

### Changed files in this implementation

- Backend: `apps/api/src/commerce/{commerce.module.ts,commerce.controller.ts,commerce.service.ts,commerce.service.spec.ts}`, `apps/api/src/app.module.ts`, `apps/api/src/main.ts`, `apps/api/src/auth/{auth.controller.ts,auth.service.ts,auth.service.spec.ts,activation.service.spec.ts}`, `apps/api/src/provisioning/{provisioning.service.ts,provisioning.service.spec.ts}`, `apps/api/src/services/plan-entitlement.service.ts`, `apps/api/src/auth/plan-limit.guard.ts`, `apps/api/src/config/env.validation.ts`, and `apps/api/src/platform/platform.service.spec.ts`.
- Database/config: `apps/api/prisma/schema.prisma`, `apps/api/prisma/migrations/20261115103000_paid_onboarding_commerce/migration.sql`, `.env.example`.
- Frontend: `apps/web/src/app/{pricing/page.tsx,register/page.tsx,checkout/page.tsx,checkout/sandbox/page.tsx,activate/page.tsx,orders/[orderId]/page.tsx}`, `apps/web/src/app/platform/{layout.tsx,catalogue/page.tsx,orders/page.tsx}`.
- Operations/audit: `apps/api/COMMERCE_ONBOARDING.md`, this report.

All other local changes present in the working tree were treated as pre-existing and preserved.

### Verification performed

- `pnpm --filter @hrm/api exec prisma generate --schema prisma/schema.prisma`: passed.
- `pnpm --filter @hrm/api exec prisma validate --schema prisma/schema.prisma`: passed using a dummy URL for schema validation only.
- Prisma `migrate diff` from the captured pre-commerce schema to the current schema: passed; generated SQL was reviewed and then used as the migration. No drop/truncate/data-deletion statements were present.
- Read-only `SELECT 1` through Prisma with the existing `.env` database URL: passed. No database migration or data write was performed.
- `pnpm --filter @hrm/api typecheck`, `pnpm --filter @hrm/api build`: passed.
- `pnpm --filter @hrm/api test -- --runInBand`: passed, 19 suites / 195 tests.
- Provisioning guard and service tests run by explicit file paths: passed, 2 suites / 5 tests.
- `pnpm --filter @hrm/web typecheck`: passed.
- `pnpm --filter @hrm/web build`: passed with broadened process permission. The normal sandbox build reproduced `spawn EPERM`; no Next.js route or compile error remained. Existing lint warnings are non-blocking.
- No database migration, provider-backed integration test, live email delivery, or browser end-to-end paid purchase was performed.

### Security and remaining manual configuration

- Keep `JWT_SECRET`, `ORDER_ACCESS_SECRET`, `PAYMENT_WEBHOOK_SECRET`, and `PROVISIONING_SERVICE_TOKEN` random, distinct, server-only values. Do not expose them in `NEXT_PUBLIC_*` variables or logs.
- Sandbox payment success is deliberately a local simulation, not evidence of a real funds transfer. `createPaymentSession` rejects production use; a real provider adapter, provider-specific signature rules, reconciliation, refund/chargeback policy and webhook network restrictions are external blockers.
- The order bearer capability is stored hashed in PostgreSQL and kept in browser `sessionStorage` so redirects in the same tab can display status. It is not a JWT and only authorizes that order. Browser XSS protections remain important.
- Buyer email is not independently verified before order creation. New owner access still requires the one-time activation email link. The development mailbox is process-memory only.
- The migration remains unapplied. Review and deploy it using the documented migration process before running the API against commerce endpoints.
- Existing organisation/subscription APIs remain intact. Legacy public organization-creating registration is gated; existing account login and invitation flows remain available.

### Local/deployment commands

Use the commands in `apps/api/COMMERCE_ONBOARDING.md`. In brief, run the existing PostgreSQL service, configure local sandbox secrets, apply the reviewed additive migration with `prisma migrate deploy` only in the intended environment, generate the client, then start `pnpm --filter @hrm/api dev` and `pnpm --filter @hrm/web dev`. Production deployment must wait for a real provider adapter and email provider configuration; production sandbox sessions are rejected.

### Updated completion estimate

Using an equal-weight 16-group rubric—1 point for complete implementation and verification, 0.5 for implementation without live verification, 0.25 for partial implementation, and 0 for missing/external blockers—the current result is approximately **41% (6.5/16)**. The end-to-end paid onboarding acceptance path is not complete because the production payment provider is absent, the migration is unapplied, buyer verification is incomplete, and database-backed/browser end-to-end tests have not run.
