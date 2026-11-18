-- Add Leave permission catalog entries without changing existing permissions.
WITH definitions("key", "name", "module", "action") AS (
  VALUES
    ('leave.view', 'View leave', 'leave', 'view'),
    ('leave.request', 'Request leave', 'leave', 'request'),
    ('leave.approve', 'Approve leave', 'leave', 'approve'),
    ('leave.cancel', 'Cancel leave', 'leave', 'cancel'),
    ('leave.manage.types', 'Manage leave types', 'leave', 'manage.types'),
    ('leave.manage.balances', 'Manage leave balances', 'leave', 'manage.balances')
)
INSERT INTO "Permission" ("id", "key", "name", "description", "module", "action", "createdAt")
SELECT
  substr(md5("key"), 1, 8) || '-' || substr(md5("key"), 9, 4) || '-' ||
  substr(md5("key"), 13, 4) || '-' || substr(md5("key"), 17, 4) || '-' ||
  substr(md5("key"), 21, 12),
  "key",
  "name",
  NULL,
  "module",
  "action",
  CURRENT_TIMESTAMP
FROM definitions
ON CONFLICT ("key") DO NOTHING;

-- Organization Admins receive all Leave permissions.
INSERT INTO "RolePermission" ("roleId", "permissionId", "createdAt")
SELECT r."id", p."id", CURRENT_TIMESTAMP
FROM "Role" r
JOIN "Permission" p ON p."key" IN (
  'leave.view',
  'leave.request',
  'leave.approve',
  'leave.cancel',
  'leave.manage.types',
  'leave.manage.balances'
)
WHERE r."scope" = 'ORGANIZATION'
  AND r."organizationId" IS NOT NULL
  AND r."key" = 'org_admin'
ON CONFLICT ("roleId", "permissionId") DO NOTHING;

-- Match the existing development HR Manager role permission allowlist.
INSERT INTO "RolePermission" ("roleId", "permissionId", "createdAt")
SELECT r."id", p."id", CURRENT_TIMESTAMP
FROM "Role" r
JOIN "Permission" p ON p."key" IN (
  'leave.view',
  'leave.request',
  'leave.approve',
  'leave.manage.types',
  'leave.manage.balances'
)
WHERE r."scope" = 'ORGANIZATION'
  AND r."organizationId" IS NOT NULL
  AND r."key" = 'hr_manager'
ON CONFLICT ("roleId", "permissionId") DO NOTHING;

-- Employees can view and request leave, but cannot approve or manage it.
INSERT INTO "RolePermission" ("roleId", "permissionId", "createdAt")
SELECT r."id", p."id", CURRENT_TIMESTAMP
FROM "Role" r
JOIN "Permission" p ON p."key" IN (
  'leave.view',
  'leave.request'
)
WHERE r."scope" = 'ORGANIZATION'
  AND r."organizationId" IS NOT NULL
  AND r."key" = 'employee'
ON CONFLICT ("roleId", "permissionId") DO NOTHING;
