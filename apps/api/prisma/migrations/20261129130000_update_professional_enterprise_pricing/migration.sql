BEGIN;

-- Earlier catalogue bootstrap created Starter/Growth/Enterprise. Ensure the
-- Professional plan required by this pricing migration exists without
-- activating it or changing existing plan/customer records.
INSERT INTO "SubscriptionPlan" ("id", "key", "name", "description", "isActive", "createdAt", "updatedAt", "productId", "entitlements", "tierRank")
SELECT 'a31ddc7c-2b77-42b0-a88d-8837c7fac2da', 'professional', 'Professional', 'Configure entitlements and a versioned price before activation.', FALSE, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP, product."id", '{}'::JSONB, 2
FROM "Product" product
WHERE product."slug" = 'hrm'
ON CONFLICT ("key") DO NOTHING;

-- Refuse a partial catalogue rather than silently publishing an incomplete price update.
DO $$
DECLARE
  matching_plans INTEGER;
BEGIN
  SELECT COUNT(*) INTO matching_plans
  FROM "SubscriptionPlan" plan
  JOIN "Product" product ON product."id" = plan."productId"
  WHERE product."slug" = 'hrm'
    AND plan."key" IN ('professional', 'enterprise');

  IF matching_plans <> 2 THEN
    RAISE EXCEPTION 'Expected Professional and Enterprise plans under the HRM product before applying subscription pricing migration; found %.', matching_plans;
  END IF;
END $$;

-- Update workforce caps while preserving registered-user seats, module access,
-- per-user fees, and all other plan entitlements.
UPDATE "SubscriptionPlan" plan
SET "entitlements" = jsonb_set(
      COALESCE(plan."entitlements", '{}'::jsonb),
      '{maxEmployees}',
      to_jsonb(CASE plan."key" WHEN 'professional' THEN 15 ELSE 60 END),
      TRUE
    ),
    "updatedAt" = CURRENT_TIMESTAMP
FROM "Product" product
WHERE product."id" = plan."productId"
  AND product."slug" = 'hrm'
  AND plan."key" IN ('professional', 'enterprise');

-- Existing subscription entitlements are snapshots. Add the workforce cap to
-- those snapshots without changing their selected price, interval, seat cap,
-- modules, or recorded payment/order history.
UPDATE "TenantSubscription" subscription
SET "entitlements" = jsonb_set(
      COALESCE(subscription."entitlements", plan."entitlements", '{}'::jsonb),
      '{maxEmployees}',
      to_jsonb(CASE plan."key" WHEN 'professional' THEN 15 ELSE 60 END),
      TRUE
    ),
    "updatedAt" = CURRENT_TIMESTAMP
FROM "SubscriptionPlan" plan
JOIN "Product" product ON product."id" = plan."productId"
WHERE subscription."planId" = plan."id"
  AND product."slug" = 'hrm'
  AND plan."key" IN ('professional', 'enterprise');

-- Retire prior active prices per interval; never delete or overwrite them.
UPDATE "PlanPrice" price
SET "isActive" = FALSE
FROM "SubscriptionPlan" plan
JOIN "Product" product ON product."id" = plan."productId"
WHERE price."planId" = plan."id"
  AND product."slug" = 'hrm'
  AND ((plan."key" = 'professional' AND price."billingInterval" = 'MONTHLY' AND price."currency" = 'INR' AND price."amountMinor" <> 269900)
    OR (plan."key" = 'professional' AND price."billingInterval" = 'YEARLY' AND price."currency" = 'INR' AND price."amountMinor" <> 2966600)
    OR (plan."key" = 'enterprise' AND price."billingInterval" = 'MONTHLY' AND price."currency" = 'INR' AND price."amountMinor" <> 599900)
    OR (plan."key" = 'enterprise' AND price."billingInterval" = 'YEARLY' AND price."currency" = 'INR' AND price."amountMinor" <> 6599900))
  AND price."isActive" = TRUE;

WITH requested("key", "billingInterval", "amountMinor") AS (
  VALUES
    ('professional', 'MONTHLY'::"BillingInterval", 269900),
    ('professional', 'YEARLY'::"BillingInterval", 2966600),
    ('enterprise', 'MONTHLY'::"BillingInterval", 599900),
    ('enterprise', 'YEARLY'::"BillingInterval", 6599900)
),
plans AS (
  SELECT plan."id" AS "planId", plan."key", requested."billingInterval", requested."amountMinor"
  FROM requested
  JOIN "SubscriptionPlan" plan ON plan."key" = requested."key"
  JOIN "Product" product ON product."id" = plan."productId" AND product."slug" = 'hrm'
),
new_versions AS (
  SELECT plans."planId", plans."key", plans."billingInterval", plans."amountMinor",
         COALESCE(MAX(price."version"), 0) + 1 AS "version"
  FROM plans
  LEFT JOIN "PlanPrice" price
    ON price."planId" = plans."planId"
   AND price."billingInterval" = plans."billingInterval"
   AND price."currency" = 'INR'
  GROUP BY plans."planId", plans."key", plans."billingInterval", plans."amountMinor"
)
INSERT INTO "PlanPrice" ("id", "planId", "billingInterval", "amountMinor", "currency", "version", "isActive", "createdAt")
SELECT md5("planId" || ':' || "billingInterval"::text || ':' || "version"::text || ':approved-20261129')::uuid::text,
       "planId", "billingInterval", "amountMinor", 'INR', "version", TRUE, CURRENT_TIMESTAMP
FROM new_versions
WHERE NOT EXISTS (
  SELECT 1 FROM "PlanPrice" existing
  WHERE existing."planId" = new_versions."planId"
    AND existing."billingInterval" = new_versions."billingInterval"
    AND existing."currency" = 'INR'
    AND existing."amountMinor" = new_versions."amountMinor"
    AND existing."isActive" = TRUE
)
ON CONFLICT ("planId", "billingInterval", "currency", "version") DO NOTHING;

COMMIT;
