# Super Admin portal execution report

**Project:** MYR HRM SaaS Platform  
**Execution date:** 2026-11-17  
**Workspace:** `C:\Users\akash\OneDrive\Desktop\HRM software`

## Outcome summary

| Area | Result | Evidence / limit |
|---|---|---|
| Super Admin navigation and dashboard | PASS for implementation; PARTIAL for live UI verification | Sidebar links, persisted collapse, active-route styling, mobile drawer, and database-backed dashboard implemented. No platform login session was available for browser workflow verification. |
| Demo Request removal | PASS | Removed from Super Admin navigation/dashboard and deleted the admin page. Public demo submission/backend routes remain intact. |
| Property Status | PASS | No Property Status field/reference exists in Subscription Management UI. Legitimate subscription, organization, and payment statuses remain. |
| Subscription assignment | PASS for code/tests; PARTIAL for persistence workflow | Added DTO fields, selected active plan/price validation, trial controls, entitlement snapshot updates, and transactional audit history. No live DB session was available to perform refresh/persistence verification. |
| PayU hosted checkout | PASS for implementation/unit coverage; BLOCKED for provider E2E | Test/production endpoint configuration, request hash, response hash, Verify Payment API reconciliation, callback/webhook handling, checkout form post, and result polling implemented. Merchant credentials and reachable PayU test account are unavailable. |
| Demo fixture | PASS for implementation; NOT RUN | Development-only command is documented and guarded to local `hrm_dev`. It intentionally seeds no successful/verified payment. Database was not available for safe execution. |
| Dashboard analytics | PASS for implementation/typecheck/build | KPIs, current plan distribution, monthly organization/subscription/user growth, verified INR revenue, current payment status, and recent records come from Prisma queries. No generated growth percentages or MRR. |
| Admin modules end-to-end audit | PARTIAL | Route inventory and API/RBAC surfaces reviewed, but every control/module was not exercised in a signed-in UI session. Existing Invoice, platform Notification, and separate subscription-history models do not exist in the schema. |

## Super Admin route inventory

- `/platform` — dashboard
- `/platform/organizations` and `/platform/organizations/[id]` — organization list/detail/status/provisioning
- `/platform/users` — platform user administration
- `/platform/invitations` and `/platform/admin-invitations` — organization and platform invitations
- `/platform/plans` and `/platform/catalogue` — plan and product catalogue
- `/platform/subscriptions` — current subscription assignment/status
- `/platform/orders` — orders and payments
- `/platform/audit-logs` — platform audit activity
- `/platform/settings` — platform settings and PayU status panel
- Shared `/documents` and `/reports` routes are linked from the platform sidebar

Routes/pages also present outside that sidebar include `/platform/invitations`, `/platform/admin-invitations`, `/platform/catalogue`, and `/platform/orders` as listed above. The removed Demo Request admin page is no longer a frontend route. API demo-request submission and administrative backend routes remain, as requested.

## Implemented changes

- Reworked the Super Admin sidebar with icon/name modes, persisted expand/collapse preference, hover titles when collapsed, active state, mobile drawer, and responsive content layout.
- Replaced the overview with live organization, user, employee, subscription, payment, revenue, activity, and plan-distribution data. Revenue is restricted to verified, non-sandbox/non-demo INR transactions. Period selection changes monthly growth and revenue charts.
- Fixed assignment contract mismatch: the frontend could submit status/price/trial fields the backend DTO rejected. The DTO now validates plan price, status and optional trial end; the service checks organization/plan/price and updates plan entitlement snapshot and audit log in one transaction.
- Added nullable `TenantSubscription.priceId` relation and additive migration `apps/api/prisma/migrations/20261117120000_link_subscription_price/migration.sql`. Migration was validated as part of Prisma schema validation but was **not applied** to a database.
- Added a dev-only fictional dataset seed and command `pnpm --filter @hrm/api demo:seed:super-admin`; details and constraints are in [SUPER_ADMIN_DEMO_DATA.md](../apps/api/SUPER_ADMIN_DEMO_DATA.md). It only targets local `hrm_dev`, uses reserved demo keys/upserts, and creates pending/failed `provider=demo` payments only. No invoice/notification/user role fixtures are included because the necessary schema relations/models are absent.
- Added PayU integration and read-only configuration status to Platform Settings. Credentials remain environment-only and API responses expose configuration booleans/endpoints/status statistics, never key/salt values.
- Added `/checkout/result`, which checks the backend payment status by transaction reference and displays verified success, pending verification, or failure. Query parameters never grant success.

## PayU design and configuration

Checkout creates a server-side pending payment using the catalog price already stored on the order, creates a random provider transaction ID, calculates the hosted checkout SHA-512 hash server-side, and returns form fields for a direct POST to PayU. Callback and webhook payloads require a valid reverse hash, matching key/transaction/order reference/amount/INR currency, and a successful Verify Payment API lookup. Only provider verified captured success marks the payment successful and queues provisioning through the existing transactional outbox. Duplicate events are idempotent; success is not downgraded by later failure callbacks.

The implementation follows PayU's hosted checkout, request/response hashing, Verify Payment API and command authentication documentation: [Hosted Checkout](https://docs.payu.in/docs/prebuilt-checkout-page-integration), [Hashing request and response](https://docs.payu.in/docs/hashing-request-and-response), [Merchant integration APIs](https://docs.payu.in/docs/apis-used-for-merchant-integration), [API authentication](https://docs.payu.in/docs/api-authentication-and-security).

Set these environment variables on the API. Never put merchant salt in frontend configuration:

```env
PAYMENT_PROVIDER_MODE=payu
PAYU_ENV=test
PAYU_MERCHANT_KEY=
PAYU_MERCHANT_SALT=
PAYU_PAYMENT_URL=https://test.payu.in/_payment
PAYU_VERIFY_PAYMENT_URL=https://test.payu.in/merchant/postservice.php?form=2
PAYU_SUCCESS_URL=https://<public-api-host>/api/v1/payments/payu/return
PAYU_FAILURE_URL=https://<public-api-host>/api/v1/payments/payu/return
PAYU_WEBHOOK_URL=https://<public-api-host>/api/v1/webhooks/payu
PUBLIC_APP_URL=https://<public-web-host>
```

For production, use `PAYU_ENV=production`, `https://secure.payu.in/_payment`, and `https://info.payu.in/merchant/postservice.php?form=2` with production-issued credentials. Configure PayU's response URL and server-to-server webhook to the routes above, use HTTPS, and allow the API host to reach PayU. Do not enable live mode before merchant credentials and callback behavior are verified.

One-time checkout/manual renewal is implemented. Automatic recurring debit/mandates and refunds are not implemented or enabled; the merchant account's capabilities and refund credentials were unavailable. Invoices are also not separately generated because the existing schema has no Invoice model.

## Verification actually run

- `pnpm --filter @hrm/api test -- --runInBand` — **32 suites, 280 tests passed**.
- Focused PayU hashing/service and platform subscription tests — **3 suites, 27 tests passed** (included in full suite).
- `pnpm --filter @hrm/api typecheck` — passed.
- `pnpm --filter @hrm/api build` — passed (includes Prisma client generation).
- `pnpm --filter @hrm/web typecheck` — passed.
- `pnpm --filter @hrm/api prisma:validate` — passed.
- `pnpm --filter @hrm/web build` — passed with `HRM_NEXT_DIST_DIR=.next-superadmin-verification` and the required build-worker permission. A normal run hit an existing OneDrive `.next-production` `EINVAL`; the isolated build succeeded. The build reported lint warnings in unrelated existing pages/components.

Not run: `pnpm install` (dependencies were already installed), migrations, seed command, database/API end-to-end, browser login/navigation/assignment/payment workflows, or PayU test/production transactions. A prior local database connectivity check could not connect to the configured `hrm_dev`, and no PayU merchant credentials/test account were supplied. No database writes were made.
