-- Grant the existing Enterprise HR Manager role access to the existing AI chat
-- permission. This is intentionally idempotent and does not grant employee or
-- platform permissions.
INSERT INTO "RolePermission" ("roleId", "permissionId", "createdAt")
SELECT r."id", p."id", CURRENT_TIMESTAMP
FROM "Role" r
JOIN "Permission" p ON p."key" = 'ai.chat'
WHERE r."scope" = 'ORGANIZATION'
  AND r."key" = 'hr_manager'
ON CONFLICT ("roleId", "permissionId") DO NOTHING;
