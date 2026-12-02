# PayU India integration audit

Audit date: 2026-11-29

## Summary

The repository already contains a PayU India hosted checkout adapter. It is not enabled in the current local environment. The exact `PAYU_SUBSCRIPTION_BILLING_NOT_CONFIGURED` error is raised by `CommerceService.createSubscriptionCheckoutSession` when `PAYMENT_PROVIDER_MODE` is anything other than `payu`. The current local `.env` sets this mode to `disabled`; `.env.example` defaults it to `sandbox`. Both are intentional payment-off modes for subscription checkout.

The local environment has no PayU merchant key, salt, success/failure callback URLs, or public app URL configured. Therefore switching the mode to `payu` alone would still leave checkout unconfigured. No credentials were invented, and the local `.env` was not edited. The safe resolution is to obtain PayU test merchant credentials and use the documented server-side configuration; the application must continue rejecting checkout until that is complete.

## Existing implementation reviewed

- `apps/api/src/commerce/commerce.service.ts` builds hosted checkout fields from persisted order amounts and organization billing snapshots, checks INR, signs requests on the server, and stores payment attempts.
- `apps/api/src/commerce/payu-hash.ts` implements the hosted checkout SHA-512 request sequence, reverse response sequence, command hash, and timing-safe hash comparison.
- PayU callbacks are hash-checked, reconciled against PayU's `verify_payment` endpoint, and compared with the stored transaction ID, amount, currency, order, and provider reference before any paid state is applied.
- Payment processing uses a unique provider event key and a database transaction. A verified subscription payment updates the tenant subscription and audit event atomically; failed or cancelled payments do not activate it. The frontend posts hosted-checkout fields to PayU and treats the return page as informational.
- Subscription checkout verifies the authenticated actor's organization, `org_admin` role, and billing permission. It derives plan price and billable seats on the backend and snapshots the order. Payment history is filtered by `order.organizationId`.
- The generic sandbox completion flow is a local HMAC-signed demo and is disallowed for organization subscription orders. This is why a sandbox mode must not be used to make subscription checkout appear successful.
- Environment validation requires PayU key, salt, callback URLs, and public app URL for `PAYMENT_PROVIDER_MODE=payu`; production requires HTTPS callback and public origins and forbids sandbox mode.

## Scope and limitations found

- Configured customer subscription plans are currently limited in code to monthly INR Professional and Enterprise. The database enum supports monthly/yearly intervals and the lifecycle date helper can advance yearly periods, but the customer catalogue and price configuration currently admit only monthly pricing. Starter/Growth and annual charges must not be described as supported until enabled in the product configuration and billing calculations.
- Trial subscriptions are represented by the existing subscription lifecycle. Subscription activation, upgrade, and manual renewal happen only after verified payment; renewal is a customer-initiated transaction, not an automatic debit.
- Payment history is stored as commerce payment/order records. There is no separate provider invoice model or PayU invoice integration.
- PayU recurring mandates are not implemented. The existing `_payment` one-time checkout and Verify Payment API do not create a standing instruction.
- No merchant account, webhook registration, sandbox transaction, or provider-side callback was available for external verification. Live PayU is not approved by this audit.

## Recurring billing documentation and merchant dependency

PayU India currently documents recurring payments using Standing Instructions (SI), through direct API integration or the Zion subscription automation platform. The documented flows require a customer consent transaction and a mandate/reference, and depending on payment instrument require pre-debit notices, recurring transaction calls, mandate cancellation, and webhook reconciliation. PayU says the merchant must have Subscription/SI enabled and directs the merchant to its Key Account Manager or onboarding team; Zion activation also requires contacting the PayU Account Manager.

Accordingly, this codebase does not claim recurring billing is enabled and does not simulate monthly renewals. Before implementing it, obtain written PayU confirmation of SI/Zion eligibility for this merchant, enabled payment instruments, the appropriate test/production credentials and endpoint contract, webhook signing/onboarding details, and test mandates. Implement and test consent, mandate lifecycle, pre-debit where applicable, recurring debit, failure/retry, cancellation/revocation, and webhook reconciliation against that confirmed product.

References (official PayU India docs):

- [Subscriptions or Recurring Payments](https://docs.payu.in/docs/introduction-recurring-payments-integration)
- [Using API Integration for Recurring Payments](https://docs.payu.in/docs/using-api-integration-recurring-payments)
- [Using Zion Subscription Automation](https://docs.payu.in/docs/using-zion-subscription-automation-platform)
- [PayU Hosted Checkout](https://docs.payu.in/docs/prebuilt-checkout-page-integration)
- [PayU hosted checkout API reference](https://docs.payu.in/reference/_payment_payu_hosted_checkout)
- [PayU hash generation](https://docs.payu.in/docs/hashing-request-and-response)

## Security review

The merchant salt is read only by the backend service and is not placed in the checkout form; the merchant key is sent as the public PayU identifier. Hash creation and response verification run server-side. Callback success alone does not activate subscriptions: server-to-server transaction verification must report a captured payment with the expected amount and transaction identifiers. Subscription ownership, amount, seat count, plan and price are resolved or checked against server-side records. Callback/event idempotency is backed by database uniqueness and transactional state changes.

Production callback URLs are required to use HTTPS. PayU sandbox and production endpoints are selected by `PAYU_ENV` and constrained to PayU's official host and path. Do not expose or log `PAYU_MERCHANT_SALT`; store merchant credentials in the deployment secret manager. Register reachable API callback URLs with the PayU merchant account. `PAYU_WEBHOOK_URL` is informational configuration in the current code and does not independently register a callback with PayU.

## Resolution

The immediate error is not a missing code path: it is the mode guard enforcing the absence of an enabled PayU merchant configuration. Preserve that guard. After PayU provides test credentials, configure the server with `PAYMENT_PROVIDER_MODE=payu`, `PAYU_ENV=test`, `PAYU_MERCHANT_KEY`, `PAYU_MERCHANT_SALT`, `PAYU_SUCCESS_URL`, `PAYU_FAILURE_URL`, and `PUBLIC_APP_URL`, then complete the sandbox procedure in `PAYU_INTEGRATION_EXECUTION_REPORT.md`. Until then, subscription checkout remains safely unavailable.
