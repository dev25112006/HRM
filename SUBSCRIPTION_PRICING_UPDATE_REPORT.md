# Subscription Pricing Update Report

> **Superseded:** This report predates the registered-user cap and Professional per-user-fee update. Use [SUBSCRIPTION_MODULE_UPDATE_REPORT.md](SUBSCRIPTION_MODULE_UPDATE_REPORT.md) for the current approved configuration and verification results.

## Pricing and limits

| Plan | Previous monthly catalog price | New monthly price | New yearly price | Previous employee cap | New employee cap |
|---|---:|---:|---:|---:|---:|
| Professional | ₹1,399 | ₹2,699 | ₹29,666 | 10 | 15 |
| Enterprise | ₹2,799 | ₹5,999 | ₹65,999 | 50 | 60 |

Prices above are catalog prices in INR. Existing per registered-user monthly fees remain in place and are added to the selected cycle total (12 months of the fee on yearly billing). Yearly savings are derived from the monthly and yearly catalog prices: Professional ₹2,722; Enterprise ₹5,989.

The existing `maxUsers` registered-user seat caps (Professional 10, Enterprise 50) and per-user fees are preserved as distinct entitlements. `maxEmployees` now governs employee capacity and does not substitute for registered-user seat counting. Consequently, an organization must satisfy both limits.

## Implementation

Files updated for this change:

- API billing and enforcement: `apps/api/src/platform/subscription-billing.ts`, `apps/api/src/platform/plan-configuration.ts`, `apps/api/src/platform/platform.service.ts`, `apps/api/src/platform/subscriptions.service.ts`, `apps/api/src/platform/scheduled-plan-change.ts`, `apps/api/src/commerce/commerce.service.ts`, `apps/api/src/services/plan-entitlement.service.ts`, `apps/api/src/services/employee-invitation.service.ts`, and `apps/api/src/employees/employees.service.ts`.
- Catalog/demo configuration: `apps/api/src/dev/seed-subscription-demos.ts`, `apps/api/src/staging/provision-demo-organizations.ts`, and `apps/api/prisma/migrations/20261129130000_update_professional_enterprise_pricing/migration.sql`.
- Web pricing and billing: `apps/web/src/app/pricing/page.tsx`, `apps/web/src/app/checkout/page.tsx`, `apps/web/src/app/subscription/page.tsx`, `apps/web/src/app/platform/plans/page.tsx`, `apps/web/src/app/platform/subscriptions/page.tsx`, and `apps/web/src/lib/platform.ts`.
- Tests updated: `apps/api/src/platform/subscription-billing.spec.ts`, `apps/api/src/commerce/commerce.service.spec.ts`, and `apps/api/src/employees/employees.service.spec.ts`. The `plan-configuration`, `subscriptions.service`, and `plan-entitlement.service` suites were also run.

- Added an additive migration at `apps/api/prisma/migrations/20261129130000_update_professional_enterprise_pricing/migration.sql`. It updates only the HRM Professional and Enterprise plan entitlements, adds `maxEmployees` to existing subscription entitlement snapshots, deactivates superseded active monthly/yearly prices, and inserts new versioned INR prices. It does not delete price versions, alter subscription `priceId` values, or rewrite orders, payments, or invoices.
- Kept `SubscriptionPlan` and `PlanPrice` schema relationships and interval/version uniqueness unchanged; no schema change is needed because yearly prices are already supported.
- Updated checkout and PayU order snapshots to select the active price by interval, calculate the cycle amount in minor units, and verify that amount against the persisted catalog price before applying payment. Renewal retains the current interval; historical subscription prices remain attached to their existing subscriptions until an explicitly processed renewal.
- Added separate employee counting and enforcement for employee creation and employee invitations. Employee-role memberships count as employees, platform accounts and admin/HR roles do not; soft-deleted employee profiles release employee capacity, while inactive memberships retain existing seat counting behavior.
- Updated public pricing, checkout, organization subscription management, Super Admin plan management, and Super Admin subscription summaries to display billing interval, employee capacity, registered-user seats, current cycle totals, and dynamically calculated yearly savings.
- Updated demo seed configuration checks for new catalog prices and employee caps. Existing demo subscription price records are not silently replaced.

## Database safety

The migration is authored but was **not applied**. No database was reset or modified, and no local `hrm_dev` connection was made. Deploy it through the normal migration process after reviewing the target environment and taking the required database backup. Historical PlanPrice versions and subscription/payment history remain intact.

## Verification run

- Focused backend tests: **passed**, 6 suites / 85 tests (`employees.service`, `plan-entitlement.service`, `subscription-billing`, `plan-configuration`, `subscriptions.service`, and `commerce.service`). Coverage includes monthly/yearly cycle calculations, savings arithmetic, yearly price version creation, monthly/yearly checkout totals, employee/user capacity behavior, and scheduled downgrade behavior.
- Backend build (`pnpm --filter @hrm/api build`): **passed**.
- Web TypeScript check (`pnpm --filter @hrm/web typecheck`): **passed**. The final production build also type-checks the latest screen edits.
- Prisma validation (`pnpm --filter @hrm/api prisma:validate`): **passed**. The sandbox initially blocked download of Prisma's schema engine; validation completed after the requested network escalation.
- Web production build (`NEXT_PUBLIC_API_BASE_URL=https://api.example.test pnpm --filter @hrm/web build`): **passed** against the final source after setting the HTTPS API origin required by `next.config` and running outside the sandbox after `spawn EPERM`. Existing unrelated lint warnings remain in other pages/components.

The toolchain reports Node `24.22.0` while the repository requests `>=24.22.1 <25`; it emitted an engine warning during verification.

## Remaining issues

- The database migration still needs to be deployed to the intended environment; this report intentionally does not apply it to the local development database.
- This repository has no dedicated invoice entity. The charged amount remains recorded on the commerce order/payment and billing history reads that persisted amount.
- Existing registered-user caps and per-user fees are intentionally retained independently of employee limits; both checks can constrain a workspace.
