# Subscription Module Update Report

## Pricing and plan limits

| Plan | Previous monthly | Previous yearly | New monthly | New yearly | Previous employee / registered-user caps | New employee / registered-user caps |
|---|---:|---:|---:|---:|---:|---:|
| Professional | ₹1,399 | Not configured | ₹2,699 | ₹29,666 | 10 / 10 | 15 / 15 |
| Enterprise | ₹2,799 | Not configured | ₹5,999 | ₹65,999 | 50 / 50 | 60 / 60 |

Catalog prices are INR amounts. Professional’s per-registered-user monthly fee is ₹49 (₹4,900 minor units). Enterprise remains at the repository’s existing configured ₹59 (₹5,900 minor units); the source contained no ₹79 configuration to preserve. Those fees remain separate from the flat catalog price and are calculated by the existing billing rules. Yearly billing charges 12 months of the per-user fee.

Yearly savings are calculated from the catalog prices: ₹2,722 for Professional and ₹5,989 for Enterprise. No savings amount is hardcoded.

## Changes made

- Updated `maxUsers` and `maxEmployees` independently to 15 / 60 for the two plans, including demo and staging configuration. Existing module entitlements remain intact.
- Added a repeatable, additive migration at `apps/api/prisma/migrations/20261129150000_refresh_subscription_business_entitlements/migration.sql` for the registered-user caps, employee caps, and updated Professional per-user fee. Active subscription snapshots receive the new capacity limits while their old per-user fee remains until explicit renewal.
- Added `interval` to the subscription checkout request and server-side validation that the selected active INR price belongs to that interval. Existing server-side plan/price lookup remains authoritative. Renewals keep the existing billing interval; upgrades must match the current interval.
- Kept PayU amount conversion in INR minor units and charge snapshots tied to the selected price and calculated total. Orders/payment history are not rewritten. PayU success still depends on provider verification; no sandbox success path was added.
- Updated subscription cards to remove the sample user-count total, show dynamically calculated yearly savings with clear interval labels, and use the requested attendance copy. Current plans have no plan-card action; a permitted renewal action is available in Subscription Status.
- Updated the demo provisioning guard and fixtures for the new plan capacities and prices.

### Files changed for this task

- API: `apps/api/src/commerce/commerce.service.ts`, `apps/api/src/commerce/commerce.service.spec.ts`, `apps/api/src/platform/subscriptions.controller.ts`, `apps/api/src/platform/subscriptions.service.ts`, `apps/api/src/platform/subscription-billing.spec.ts`, `apps/api/src/platform/platform.service.spec.ts`, `apps/api/src/dev/seed-subscription-demos.ts`, `apps/api/src/staging/provision-demo-organizations.ts`, `apps/api/src/staging/provision-demo-organizations.spec.ts`, `apps/api/src/provisioning/provisioning.service.ts`, and `apps/api/src/provisioning/provisioning.staging.spec.ts`.
- Web: `apps/web/src/app/subscription/page.tsx`.
- Database: `apps/api/prisma/migrations/20261129150000_refresh_subscription_business_entitlements/migration.sql`.

Existing pending migration `apps/api/prisma/migrations/20261129130000_update_professional_enterprise_pricing/migration.sql` creates the versioned monthly and yearly catalog prices and adjusts employee limits. Apply both migrations in chronological order using the regular deployment workflow.

## Database and billing safety

No database migration was applied and no local `hrm_dev` database was accessed. No organization, subscription, payment, invoice, or historical price row was deleted or overwritten. The older active PlanPrice versions are retired by the existing versioned pricing migration; new prices are inserted under new versions. Existing subscriptions retain their attached `priceId` and historical per-user fee snapshot until an explicit renewal.

The current PayU subscription checkout is a hosted one-time payment for the selected billing period, followed by verified callback handling. This repository does not implement PayU standing instructions/mandates or automatic recurring charges. Production PayU credentials, callback URLs, and account-side subscription activation are also not configured in this workspace; the local provider mode remains disabled. Therefore the module does not claim automatic recurring billing is active. PayU recurring billing requires the merchant’s account and recurring flow to be enabled and implemented using PayU’s [recurring payment overview](https://docs.payu.in/docs/introduction-recurring-payments-integration) and [recurring API guide](https://docs.payu.in/docs/using-api-integration-recurring-payments). The existing callback verification approach is documented in PayU’s [Verify Payment API](https://docs.payu.in/reference/verify_payment_api).

## Verification

- Focused API tests: **passed**, 6 suites / 86 tests across `commerce.service`, `platform.service`, `subscription-billing`, `subscriptions.service`, `provisioning.staging`, and `staging/provision-demo-organizations`. Includes monthly/yearly totals, yearly savings, mismatched interval rejection, registered-user capacity, and provisioning checks.
- API production build: **passed**, `pnpm --filter @hrm/api build`.
- Web typecheck: **passed**, `pnpm --filter @hrm/web typecheck`.
- Web production build: **passed**, `NEXT_PUBLIC_API_BASE_URL=https://api.example.test pnpm --filter @hrm/web build`. Existing lint warnings remain in unrelated files.
- Prisma schema validation: **passed**, `pnpm --filter @hrm/api prisma:validate`. This did not connect to or modify a database.
- The environment emits an engine warning: repository requires Node `>=24.22.1 <25`, installed version is `24.22.0`.

## Remaining work

- Apply both pending migrations to the intended database after the normal deployment review. They were deliberately not run locally.
- Configure PayU merchant credentials and callback URLs in the deployment environment. Enable and implement PayU’s recurring mandate/standing-instruction flow separately if automatic renewal is required.
- No dedicated invoice model exists in this repository; billing history shows the persisted commerce payment/order amount.
