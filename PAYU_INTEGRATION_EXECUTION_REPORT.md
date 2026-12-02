# PayU integration execution report

Execution date: 2026-11-29

## Root cause of the original error

`CommerceService.createSubscriptionCheckoutSession` checks `PAYMENT_PROVIDER_MODE` before creating or reading subscription checkout data. It raises `PAYU_SUBSCRIPTION_BILLING_NOT_CONFIGURED` unless the value is exactly `payu`. The current local `.env` explicitly sets `PAYMENT_PROVIDER_MODE=disabled`; the example file defaults to `sandbox`. Both are deliberate safe defaults. The local environment contains no merchant key/salt or PayU callback URLs, so changing only the mode would not enable a working checkout. No local secret was printed or changed.

## Work completed

- Audited the payment service/controller, callback and webhook routes, payment/order Prisma models, subscription lifecycle and seat calculations, environment validation, checkout frontend, existing tests, deployment guide, and commerce onboarding runbook.
- Confirmed the existing PayU hosted checkout adapter uses backend request/response hashing and server-to-server Verify Payment reconciliation. It updates payment and subscription state only after verified captured status, with duplicate-event protection and organization-scoped billing history.
- Added a configuration validation test covering complete PayU test configuration and each required missing field.
- Clarified sandbox vs real PayU setup and the root cause in `.env.example` and `apps/api/COMMERCE_ONBOARDING.md`; updated `DEPLOYMENT_GUIDE.md` to reflect the current implementation and limitations.
- Created `PAYU_INTEGRATION_AUDIT.md` and documented exact sandbox setup/merchant dependencies there and below.
- No production payment was run, no database migration was applied, and `.env` credentials were not changed.

## Files modified for this task

- `.env.example`
- `apps/api/COMMERCE_ONBOARDING.md`
- `apps/api/src/config/env.validation.spec.ts`
- `DEPLOYMENT_GUIDE.md`
- `PAYU_INTEGRATION_AUDIT.md`
- `PAYU_INTEGRATION_EXECUTION_REPORT.md`

The working tree already contained unrelated modifications before this task; they were preserved. In particular, the core PayU service and frontend code were already modified in the checkout and were audited but not rewritten as part of this task.

## Environment variables

For real PayU test hosted checkout, configure these in the API environment/secret store:

```text
PAYMENT_PROVIDER_MODE=payu
PAYU_ENV=test
PAYU_MERCHANT_KEY=<PayU-issued test merchant key>
PAYU_MERCHANT_SALT=<PayU-issued test merchant salt>
PAYU_SUCCESS_URL=https://<public-api-host>/api/v1/payments/payu/return
PAYU_FAILURE_URL=https://<public-api-host>/api/v1/payments/payu/return
PUBLIC_APP_URL=https://<public-frontend-origin>
```

Optional endpoint overrides default to official PayU test endpoints and are host/path constrained:

```text
PAYU_PAYMENT_URL=https://test.payu.in/_payment
PAYU_VERIFY_PAYMENT_URL=https://test.payu.in/merchant/postservice.php?form=2
PAYU_WEBHOOK_URL=https://<public-api-host>/api/v1/webhooks/payu
```

`PAYU_WEBHOOK_URL` is only applicable if PayU enables and registers that delivery for the merchant. Do not set the salt in a `NEXT_PUBLIC_*` variable. Production requires PayU production onboarding/credentials, `PAYMENT_PROVIDER_MODE=payu`, `PAYU_ENV=production`, HTTPS URLs, and an explicit production release decision. Staging must use `PAYU_ENV=test`. `PAYMENT_PROVIDER_MODE=disabled` stops payment; `sandbox` only enables the local signed demo for eligible non-subscription orders.

## PayU merchant dashboard and account setup

1. Obtain a PayU India merchant account and the separate test merchant key and salt from the account/dashboard.
2. Ask PayU to enable hosted checkout/test transactions for the merchant, and confirm the test payment instruments and Verify Payment API access.
3. Make the API callback endpoint publicly reachable over HTTPS. Configure the success and failure return URLs to `/api/v1/payments/payu/return` and verify PayU can POST to them.
4. If PayU webhook delivery is included in the merchant setup, register `/api/v1/webhooks/payu` and confirm the event format/hash contract with PayU. The handler validates PayU response hash and performs server-side Verify Payment reconciliation.
5. Store credentials in the API secret manager, set the variables above, restart the API, and check the platform-admin PayU status endpoint for configured flags. Never expose salt or place production keys in local development.
6. Do not enable production payments until successful, failed and cancelled sandbox callbacks, amount mismatch, duplicate callback, and subscription provisioning/reconciliation behavior have been observed end to end.

## Subscription scope and recurring requirements

The current customer plan catalog is constrained to monthly INR Professional and Enterprise plans. Starter/Growth and yearly price support are not currently wired into customer plan configuration and seat billing. Trial, upgrade, downgrade scheduling, manual renewal, seat-limit enforcement, plan entitlement snapshots, and payment history are implemented in existing subscription code. Automatic recurring debits and a separate invoice artifact are not implemented.

PayU India documents recurring subscriptions using Standing Instructions through direct APIs or Zion. These are separate from one-time hosted checkout. PayU's documentation requires the merchant to enable subscriptions/SI via its Key Account Manager/onboarding team; Zion activation also needs the PayU Account Manager. Obtain confirmation of merchant eligibility, payment methods, test/production product access, webhook contract, and relevant credentials before building SI consent, mandate storage/revocation, required pre-debit notices, recurring charges, retry/failure synchronization, and cancellation. Until account activation and this lifecycle are completed and tested, recurring billing remains a blocker and is not claimed as enabled.

Official references: [PayU recurring overview](https://docs.payu.in/docs/introduction-recurring-payments-integration), [recurring API integration](https://docs.payu.in/docs/using-api-integration-recurring-payments), [Zion platform](https://docs.payu.in/docs/using-zion-subscription-automation-platform), [hosted checkout](https://docs.payu.in/docs/prebuilt-checkout-page-integration), and [hosted checkout hash reference](https://docs.payu.in/reference/_payment_payu_hosted_checkout).

## Tests and builds

| Check | Result |
| --- | --- |
| Focused commerce, PayU hash/service, and environment tests | Passed: 4 suites, 65 tests. |
| Full API unit suite | Passed: 52 suites, 511 tests. The full run preceded the additional env-validation test below. |
| PayU environment validation suite after the additional test | Passed: 1 suite, 20 tests, including each required missing PayU field. The full-suite total would be 512 tests with the new test included. |
| API build | Passed (`pnpm --filter @hrm/api build`). |
| Prisma validation | Passed (`pnpm --filter @hrm/api prisma:validate`); required outside-sandbox retry because the sandbox network proxy refused Prisma's schema engine download. No migration was applied. |
| Initial web build | Failed configuration check because the checkout's local API URL was not an HTTPS origin. |
| Web build retry | Passed with the disposable `https://api.example.test` build-time API origin; Next.js reported pre-existing lint warnings. This does not make a payment or contact the provider. |

The environment showed Node `24.22.0`, while the package declares `>=24.22.1 <25`; pnpm emitted an engine warning. This did not prevent the passing API checks. No isolated PostgreSQL integration test or real PayU sandbox checkout was run because merchant credentials and an isolated provider test setup were unavailable.

## Exact PayU sandbox checkout procedure

1. Obtain PayU-issued test key/salt and enable test hosted checkout for the merchant.
2. Put the values in the API environment only. Set `PAYMENT_PROVIDER_MODE=payu`, `PAYU_ENV=test`, both callback URLs to the public HTTPS API callback, and `PUBLIC_APP_URL` to the frontend origin. Keep existing JWT/database secrets untouched.
3. Start the API and web app. In `/platform/catalogue`, configure and activate an INR monthly Professional or Enterprise plan with a positive price, user limit, and valid module entitlements.
4. Sign in as an organization admin with billing permission and open `/subscription`. Initiate a subscribe, upgrade, or eligible manual renewal.
5. Complete a successful transaction using PayU's test instruments. Confirm the return reaches `/checkout/result`, then inspect subscription payment history and platform order/payment records. The server must have verified callback hash and PayU Verify Payment captured status before activation.
6. Repeat with PayU test failure and cancellation cases. Confirm the subscription remains unchanged and payment/order shows failure/cancellation.
7. Confirm duplicate callback delivery is acknowledged without repeating subscription state changes. Do not use the local `/checkout/sandbox` completion route as evidence of a PayU test.

## Remaining blockers

- PayU test merchant credentials and callback delivery are missing; full end-to-end integration is not verified.
- Current local configuration has PayU disabled, so subscription checkout correctly remains unavailable until the merchant settings are supplied.
- PayU SI/Zion activation and recurring mandate lifecycle are outstanding.
- Current customer plan configuration is monthly INR Professional/Enterprise; no Starter/Growth or yearly customer billing support is claimed.
- Production activation requires merchant production onboarding, secrets, callback registration, and end-to-end staging sign-off.
