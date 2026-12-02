-- Grant the existing Enterprise organization-admin role access to the existing
-- AI permission. This is idempotent and remains organization-scoped.
INSERT INTO "RolePermission" ("roleId", "permissionId", "createdAt")
SELECT r."id", p."id", CURRENT_TIMESTAMP
FROM "Role" r
JOIN "Permission" p ON p."key" = 'ai.chat'
WHERE r."scope" = 'ORGANIZATION'
  AND r."key" = 'org_admin'
ON CONFLICT ("roleId", "permissionId") DO NOTHING;
