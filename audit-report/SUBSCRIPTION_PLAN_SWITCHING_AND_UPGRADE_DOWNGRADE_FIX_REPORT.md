# Subscription Plan Switching and Upgrade/Downgrade Fix Report

Date: 2026-12-01

## Status

**IMPLEMENTED** — the frontend and backend now classify plan actions from authoritative catalog metadata and enforce the same rules server-side. Live PayU completion and database-backed UI verification were not performed in this task.

## Root cause

The subscription page had three related gaps:

1. The customer-facing plan endpoint returned only Professional and Enterprise, excluding the configured Starter plan.
2. The UI treated all lower-tier plans as an unlabelled scheduled state and did not represent billing-cycle changes as a distinct action. It also had no checkout action for switching the current plan between monthly and yearly prices.
3. The backend checkout contract accepted only `SUBSCRIBE`, `RENEW`, and `UPGRADE`, so a same-tier billing-cycle switch could not be validated or completed through the existing PayU flow.

The reported Enterprise case is now derived from `tierRank`: Professional is lower and is labeled `Downgrade`; Enterprise is the exact active plan and is labeled `Current plan`. No price string or array order is used for classification.

## Files modified

- `apps/api/src/platform/subscriptions.service.ts`
  - Includes Starter, Professional, and Enterprise in the authenticated available-plan catalog.
- `apps/api/src/platform/subscriptions.controller.ts`
  - Accepts the explicit `SWITCH_CYCLE` checkout action.
  - Validates downgrade plan keys as strings and delegates actual catalog/tier validation to the service instead of maintaining a hardcoded allowlist.
- `apps/api/src/commerce/commerce.service.ts`
  - Adds backend validation for same-plan billing-cycle changes.
  - Adds payment-success application for `SWITCH_CYCLE` only after the verified PayU event.
  - Preserves idempotency, catalog price lookup, backend usage counts, amount snapshots, audit events, and existing upgrade validation.
- `apps/web/src/app/subscription/page.tsx`
  - Uses server-provided `tierRank`, active plan ID, and billing interval.
  - Shows `Current plan`, `Upgrade`, `Downgrade`, `Switch billing cycle`, `Renew plan`, or `Subscribe` as appropriate.
  - Sends lower-tier selections to the existing scheduled-downgrade flow rather than charging immediately.
  - Allows monthly/yearly selection for the current plan and routes a changed interval through the verified checkout flow.
  - Displays Starter when it is present in the catalog and updates the plan grid layout/empty state accordingly.

## Canonical action rules

For an active subscription, the UI and backend use the catalog’s numeric `tierRank`:

| Current | Target tier | Target cycle | Action |
|---|---|---|---|
| Any | Higher | Same supported cycle | Upgrade |
| Any | Lower | Current cycle | Downgrade, scheduled at renewal |
| Same plan | Same | Same cycle | Current plan |
| Same plan | Same | Different supported cycle | Switch billing cycle |

The backend independently reloads the organization, active subscription, target plan, and target price. It ignores frontend-supplied prices, ranks, entitlements, and organization IDs. The frontend uses the returned plan metadata only for presentation and request selection.

## Upgrade and billing-cycle payment handling

Upgrades retain the existing PayU checkout and webhook verification. The server calculates the payable amount from the persisted target price, persisted entitlement fee, and backend membership count. A successful provider verification is required before the subscription is changed.

Billing-cycle switching uses the same verified payment path with action `SWITCH_CYCLE`. It requires the same active plan, a different monthly/yearly price for that plan, matching currency, and an active subscription. The verified payment updates the subscription period and writes the normal subscription history/audit records. Duplicate requests remain protected by the existing idempotency key and request-hash checks.

## Downgrade handling

Downgrades use the existing `/subscriptions/downgrade` scheduling flow. The service requires an active subscription with a future renewal date, verifies that the target catalog tier is lower, loads the price for the current billing interval, and checks both registered-user and employee limits before scheduling. If current usage exceeds the target plan, the request is rejected with a clear conflict and no users, employees, or data are removed. The current plan remains active until the renewal flow applies the scheduled change.

## Authorization and payment security

- Subscription viewing remains restricted to organization roles with `subscriptions.view`.
- Plan changes remain restricted to `org_admin` with `subscriptions.billing.manage`.
- Employees and HR managers cannot initiate plan changes even if a forged token contains the billing permission.
- Organization identity comes from the verified session.
- PayU signature verification and post-payment catalog snapshot validation remain unchanged.
- No direct subscription activation was added to the UI or controller.

## Tests and checks

- Frontend TypeScript: **passed** — `pnpm --filter @hrm/web typecheck`.
- Backend TypeScript: **passed** — `pnpm --filter @hrm/api typecheck`.
- Commerce service tests: **passed** — 1 suite, 41 tests, including payment verification, idempotency, usage-based billing, upgrade validation, and downgrade renewal checks.
- Subscription authorization and billing helper tests: **passed** — 15 tests.
- `git diff --check`: no whitespace errors were introduced.
- Live PayU payment, browser plan-card verification, and post-webhook refresh: **not claimed**; payment-provider credentials and a live authorized payment flow were not exercised.

## Database safety

No migration, reset, `db push`, table write, migration-history edit, `hrm_dev` access, production access, or secret/environment-file change was performed. No schema change was required.

## Remaining deployment requirements

Run the normal read-only schema/status checks and then verify with an authorized Enterprise organization-admin session that Professional is labeled `Downgrade`, Enterprise is labeled `Current plan`, and the selected billing interval refreshes after a verified PayU callback. Validate the same matrix for Starter and Professional accounts in a non-production environment before release.
