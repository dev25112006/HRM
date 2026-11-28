BEGIN;

INSERT INTO "Permission" ("id", "key", "name", "description", "module", "action", "createdAt")
VALUES (
  '9b35e7e6-84b7-44fa-8fd0-a7b7d6c1b255',
  'platform.plans.manage',
  'Manage subscription plans and prices',
  'Create and update Professional and Enterprise plan configuration and monthly price versions',
  'platform.plans',
  'manage',
  CURRENT_TIMESTAMP
)
ON CONFLICT ("key") DO NOTHING;

INSERT INTO "RolePermission" ("roleId", "permissionId", "createdAt")
SELECT r."id", p."id", CURRENT_TIMESTAMP
FROM "Role" r
JOIN "Permission" p ON p."key" = 'platform.plans.manage'
WHERE r."scope" = 'PLATFORM'
  AND r."organizationId" IS NULL
  AND r."key" = 'platform_admin'
ON CONFLICT ("roleId", "permissionId") DO NOTHING;

COMMIT;
