-- HR Managers can manage mandatory document rules as part of their assigned
-- document administration scope. Add only the missing mapping; retain every
-- organization-specific permission already assigned to each role.
INSERT INTO "RolePermission" ("roleId", "permissionId", "createdAt")
SELECT r."id", p."id", CURRENT_TIMESTAMP
FROM "Role" r
JOIN "Permission" p ON p."key" = 'documents.requirements.manage'
WHERE r."scope" = 'ORGANIZATION'
  AND r."organizationId" IS NOT NULL
  AND r."key" = 'hr_manager'
ON CONFLICT ("roleId", "permissionId") DO NOTHING;
