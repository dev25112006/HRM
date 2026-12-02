# SaaS subscription and billing audit

## Implemented

- Product, plan, price, order, payment, webhook event, outbox, email attempt, provisioning, tenant subscription, and subscription event models exist in `apps/api/prisma/schema.prisma`.
- Checkout order creation requires an `Idempotency-Key` at `commerce.controller.ts`; service stores access tokens hashed and snapshots plan/pricing/entitlements.
- PayU response hash/provider verification exists, with unit coverage for forged callbacks, mismatched amounts, captured-state verification, and idempotent provisioning enqueue (`commerce/payu.service.spec.ts`). Generic webhooks validate timestamp/signature and persist event IDs.
- Outbox processing has retry/backoff/dead-letter handling and platform admin retry. Subscription access/lifecycle and module entitlements have service/guard code and tests.
- Employee entitlement checks are called from `employees.service.ts` create flow and `employee-manual.service.ts`; direct guard `PlanLimitGuard` exists but is not globally bound in `app.module.ts`.

## Not established or incomplete

- `PAYMENT_PROVIDER_MODE` defaults to `sandbox` in env validation/service. Sandbox payment completion is disabled when `NODE_ENV=production`, which fails closed for that endpoint, but startup does not require a production payment mode/provider configuration.
- Service explicitly refuses subscription checkout when only sandbox payments are configured; therefore a default configuration does not represent a sellable subscription workflow.
- Production PayU account, URLs, callback delivery, signature secret, settlement reconciliation, refunds, chargebacks, provider retries, and actual test transaction are not proven by repository inspection.
- Payment history/invoice UX exists only partially; no verified invoice generation, tax invoice numbering, refund workflow, or accounting export was identified.
- Plans Starter/Growth/Enterprise are not verified as authoritative data in production. UI pricing copy does not prove matching backend price records or entitlements.
- Seat/user-seat limits, employee limits for every path, additional seat purchases, upgrade/downgrade proration, renewal failure, grace-period suspension and reactivation require workflow-level tests. Entitlement checks exist, but no integration evidence covers races or imports/manual provisioning.
- Webhook idempotency is implemented, but no operational replay/reconciliation tooling or alerting/queue visibility evidence was found.

## Required before charging customers

1. Decide and lock provider mode per environment; production startup should fail unless a live provider is configured and sandbox routes are disabled.
2. Verify provider signatures, amount/currency/order ownership, event idempotency, duplicate/out-of-order callbacks, and provider-side reconciliation in staging.
3. Add contract tests for plan changes, renewal/expiry/suspension, seats and employee limits across API entry points, concurrent requests and retries.
4. Implement and test invoice/payment history, refund/chargeback states and support reconciliation.
5. Add alerts and an operations dashboard for payment verification failures, aged outbox jobs, dead letters, email delivery and webhook latency.
6. Keep customer billing disabled until test transactions reconcile against provider records.
