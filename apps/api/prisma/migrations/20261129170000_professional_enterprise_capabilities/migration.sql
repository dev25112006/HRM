BEGIN;

-- Catalog-only, repeatable capability update. Existing subscriptions retain
-- their entitlement snapshots until normal renewal/plan-change processing.
DO $$
DECLARE found_plans INTEGER;
BEGIN
  SELECT COUNT(*) INTO found_plans
  FROM "SubscriptionPlan" plan
  JOIN "Product" product ON product."id" = plan."productId"
  WHERE product."slug" = 'hrm'
    AND plan."key" IN ('professional', 'enterprise');
  IF found_plans <> 2 THEN
    RAISE EXCEPTION 'Expected both existing HRM Professional and Enterprise plans; found %.', found_plans;
  END IF;
END $$;

UPDATE "SubscriptionPlan" plan
SET "entitlements" = COALESCE(plan."entitlements", '{}'::jsonb) ||
  CASE plan."key"
    WHEN 'professional' THEN jsonb_build_object(
      'maxEmployees', 15,
      'maxUsers', 15,
      'perUserMonthlyFeeMinor', 4900,
      'attendanceImageCapture', TRUE,
      'attendanceLocationRequired', FALSE,
      'advancedLeaveManagement', FALSE,
      'advancedDocuments', FALSE,
      'maxDocumentsPerEmployee', 2,
      'detailedPayslips', FALSE,
      'aiChatbot', FALSE,
      'assetManagement', FALSE,
      'employeeHelpdesk', FALSE,
      'trainingDevelopment', FALSE,
      'advancedAnalytics', FALSE
    )
    WHEN 'enterprise' THEN jsonb_build_object(
      'maxEmployees', 60,
      'maxUsers', 60,
      'perUserMonthlyFeeMinor', 5900,
      'attendanceImageCapture', TRUE,
      'attendanceLocationRequired', TRUE,
      'advancedLeaveManagement', TRUE,
      'advancedDocuments', TRUE,
      'detailedPayslips', TRUE,
      'aiChatbot', TRUE,
      'assetManagement', TRUE,
      'employeeHelpdesk', TRUE,
      'trainingDevelopment', TRUE,
      'advancedAnalytics', TRUE
    )
  END || jsonb_build_object(
  'modules', CASE plan."key"
    WHEN 'professional' THEN (
      SELECT COALESCE(jsonb_agg(to_jsonb(module_key) ORDER BY module_key), '[]'::jsonb)
      FROM (
        SELECT jsonb_array_elements_text(CASE WHEN jsonb_typeof(plan."entitlements"->'modules') = 'array' THEN plan."entitlements"->'modules' ELSE '[]'::jsonb END) AS module_key
        UNION SELECT unnest(ARRAY['dashboard','employees','attendance','leave','recruitment','payroll','reports','settings','documents'])
      ) modules
      WHERE module_key NOT IN ('vendors','ai-reporting','advanced-analytics','asset-management','employee-helpdesk','training-development')
    )
    WHEN 'enterprise' THEN (
      SELECT COALESCE(jsonb_agg(to_jsonb(module_key) ORDER BY module_key), '[]'::jsonb)
      FROM (
        SELECT jsonb_array_elements_text(CASE WHEN jsonb_typeof(plan."entitlements"->'modules') = 'array' THEN plan."entitlements"->'modules' ELSE '[]'::jsonb END) AS module_key
        UNION SELECT unnest(ARRAY['dashboard','employees','attendance','leave','recruitment','payroll','reports','settings','documents','vendors','ai-reporting','advanced-analytics','asset-management','employee-helpdesk','training-development'])
      ) modules
    )
  END
  ),
  "updatedAt" = CURRENT_TIMESTAMP
FROM "Product" product
WHERE product."id" = plan."productId"
  AND product."slug" = 'hrm'
  AND plan."key" IN ('professional', 'enterprise');

-- maxStorageMb intentionally remains unconfigured until the business approves
-- a cap. Existing tenant snapshots and payment history are not modified.

COMMIT;
