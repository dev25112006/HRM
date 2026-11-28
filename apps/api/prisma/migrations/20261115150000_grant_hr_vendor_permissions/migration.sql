-- Give existing and future organization HR Manager roles the explicit vendor
-- permissions needed by the vendor module. Organization Admins keep their
-- existing full access; employee roles are deliberately unchanged.
INSERT INTO "RolePermission" ("roleId", "permissionId", "createdAt")
SELECT r."id", p."id", CURRENT_TIMESTAMP
FROM "Role" r
JOIN "Permission" p ON p."key" IN ('vendors.view', 'vendors.manage')
WHERE r."scope" = 'ORGANIZATION'
  AND r."organizationId" IS NOT NULL
  AND r."key" = 'hr_manager'
ON CONFLICT ("roleId", "permissionId") DO NOTHING;
