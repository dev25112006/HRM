-- Give organization report access an explicit, shared permission for the
-- Reports navigation and overview. Individual report sections remain governed
-- by their existing section permissions in ReportsService.
INSERT INTO "Permission" ("id", "key", "name", "description", "module", "action", "createdAt")
VALUES (
  substr(md5('reports.view'), 1, 8) || '-' || substr(md5('reports.view'), 9, 4) || '-' ||
  substr(md5('reports.view'), 13, 4) || '-' || substr(md5('reports.view'), 17, 4) || '-' ||
  substr(md5('reports.view'), 21, 12),
  'reports.view', 'View reports', 'Open organization reports and view authorized report sections', 'reports', 'view', CURRENT_TIMESTAMP
)
ON CONFLICT ("key") DO NOTHING;

INSERT INTO "RolePermission" ("roleId", "permissionId", "createdAt")
SELECT r."id", p."id", CURRENT_TIMESTAMP
FROM "Role" r
JOIN "Permission" p ON p."key" = 'reports.view'
WHERE r."scope" = 'ORGANIZATION'
  AND r."organizationId" IS NOT NULL
  AND r."key" IN ('org_admin', 'hr_manager')
ON CONFLICT ("roleId", "permissionId") DO NOTHING;
