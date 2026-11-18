-- Grant existing authorized HR and platform roles the consolidated module capabilities.
INSERT INTO "Permission" ("id", "key", "name", "description", "module", "action", "createdAt") VALUES
  ('d0c00000-0000-4000-8000-000000000001', 'platform.documents.view', 'View document platform overview', 'View anonymized aggregate document module health metrics without access to employee files', 'platform.documents', 'view', CURRENT_TIMESTAMP)
ON CONFLICT ("key") DO NOTHING;

INSERT INTO "RolePermission" ("roleId", "permissionId", "createdAt")
SELECT r."id", p."id", CURRENT_TIMESTAMP
FROM "Role" r JOIN "Permission" p ON p."key" = 'documents.requirements.manage'
WHERE r."scope" = 'ORGANIZATION' AND r."organizationId" IS NOT NULL AND r."key" = 'hr_manager'
ON CONFLICT ("roleId", "permissionId") DO NOTHING;

INSERT INTO "RolePermission" ("roleId", "permissionId", "createdAt")
SELECT r."id", p."id", CURRENT_TIMESTAMP
FROM "Role" r JOIN "Permission" p ON p."key" = 'platform.documents.view'
WHERE r."scope" = 'PLATFORM' AND r."organizationId" IS NULL AND r."key" = 'platform_admin'
ON CONFLICT ("roleId", "permissionId") DO NOTHING;
