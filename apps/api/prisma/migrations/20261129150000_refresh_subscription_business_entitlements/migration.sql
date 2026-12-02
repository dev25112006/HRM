BEGIN;

-- Update only the two approved HRM plans. Existing module entitlements remain intact.
DO $$
DECLARE found_plans INTEGER;
BEGIN
  SELECT COUNT(*) INTO found_plans
  FROM "SubscriptionPlan" p
  JOIN "Product" product ON product."id" = p."productId"
  WHERE product."slug" = 'hrm' AND p."key" IN ('professional', 'enterprise');
  IF found_plans <> 2 THEN
    RAISE EXCEPTION 'Expected Professional and Enterprise HRM plans; found %.', found_plans;
  END IF;
END $$;

UPDATE "SubscriptionPlan" p
SET "entitlements" = COALESCE(p."entitlements", '{}'::jsonb) || jsonb_build_object(
      'maxEmployees', CASE p."key" WHEN 'professional' THEN 15 ELSE 60 END,
      'maxUsers', CASE p."key" WHEN 'professional' THEN 15 ELSE 60 END
    ),
    "updatedAt" = CURRENT_TIMESTAMP
FROM "Product" product
WHERE product."id" = p."productId" AND product."slug" = 'hrm'
  AND p."key" IN ('professional', 'enterprise');

-- Keep active subscription capacity snapshots aligned, while retaining their
-- historical per-user billing fee until an explicit renewal uses the new plan fee.
UPDATE "TenantSubscription" s
SET "entitlements" = COALESCE(s."entitlements", p."entitlements", '{}'::jsonb) || jsonb_build_object(
      'maxEmployees', CASE p."key" WHEN 'professional' THEN 15 ELSE 60 END,
      'maxUsers', CASE p."key" WHEN 'professional' THEN 15 ELSE 60 END,
      'perUserMonthlyFeeMinor', CASE p."key" WHEN 'professional' THEN 4900 ELSE 5900 END
    ),
    "updatedAt" = CURRENT_TIMESTAMP
FROM "SubscriptionPlan" p
JOIN "Product" product ON product."id" = p."productId" AND product."slug" = 'hrm'
WHERE s."planId" = p."id" AND p."key" IN ('professional', 'enterprise');

COMMIT;
