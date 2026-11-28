-- Organization administrators need the persisted vendor permissions used by
-- navigation and the vendor API. Restrict these grants to tenant roles only.
INSERT INTO "RolePermission" ("roleId", "permissionId", "createdAt")
SELECT r."id", p."id", CURRENT_TIMESTAMP
FROM "Role" r
JOIN "Permission" p ON p."key" IN ('vendors.view', 'vendors.manage')
WHERE r."scope" = 'ORGANIZATION'
  AND r."organizationId" IS NOT NULL
  AND r."key" = 'org_admin'
ON CONFLICT ("roleId", "permissionId") DO NOTHING;
