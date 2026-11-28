-- Add missing permission catalog entries required by core HR, attendance,
-- vendor, organization settings, and platform workflows.
WITH definitions("key", "name", "description", "module", "action") AS (
  VALUES
    ('employees.view', 'View employees', 'View employees in the assigned organization', 'employees', 'view'),
    ('employees.create', 'Create employees', 'Create employees in the assigned organization', 'employees', 'create'),
    ('employees.update', 'Update employees', 'Update employees in the assigned organization', 'employees', 'update'),
    ('employees.deactivate', 'Deactivate employees', 'Deactivate employees in the assigned organization', 'employees', 'deactivate'),
    ('attendance.view', 'View attendance', 'View attendance in the assigned organization', 'attendance', 'view'),
    ('attendance.manage', 'Manage attendance', 'Manage attendance records and schedules', 'attendance', 'manage'),
    ('attendance.report', 'Report attendance', 'View attendance reports', 'attendance', 'report'),
    ('attendance.checkin', 'Check in', 'Record own attendance check-in', 'attendance', 'checkin'),
    ('attendance.checkout', 'Check out', 'Record own attendance check-out', 'attendance', 'checkout'),
    ('vendors.view', 'View vendors', 'View vendors for the assigned organization', 'vendors', 'view'),
    ('vendors.manage', 'Manage vendors', 'Create and manage vendors for the assigned organization', 'vendors', 'manage'),
    ('roles.manage', 'Manage organization roles', 'Assign non-platform permissions to organization roles', 'settings', 'manage'),
    ('settings.organization.view', 'View organization settings', 'View organization settings permitted to the assigned HR role', 'settings', 'view'),
    ('settings.organization.update', 'Update organization settings', 'Update organization settings', 'settings', 'update'),
    ('settings.attendance.manage', 'Manage attendance settings', 'Manage organization attendance configuration', 'settings', 'attendance.manage'),
    ('settings.leave.manage', 'Manage leave settings', 'Manage organization leave configuration', 'settings', 'leave.manage'),
    ('settings.payroll.manage', 'Manage payroll settings', 'Manage organization payroll configuration', 'settings', 'payroll.manage'),
    ('settings.hr.manage', 'Manage HR settings', 'Manage organization HR configuration', 'settings', 'hr.manage'),
    ('settings.roles.manage', 'Manage organization roles', 'Manage role permissions for the assigned organization', 'settings', 'roles.manage'),
    ('platform.tenants.view', 'View tenants', 'View platform organizations and tenants', 'platform', 'tenants.view'),
    ('platform.tenants.manage', 'Manage tenants', 'Manage platform organizations and tenants', 'platform', 'tenants.manage'),
    ('platform.plans.manage', 'Manage subscription plans and prices', 'Manage platform subscription plans and prices', 'platform.plans', 'manage'),
    ('platform.users.view', 'View platform users', 'View platform users', 'platform', 'users.view'),
    ('platform.users.manage', 'Manage platform users', 'Manage platform users', 'platform', 'users.manage'),
    ('platform.documents.view', 'View document platform overview', 'View the platform document overview', 'platform.documents', 'view')
)
INSERT INTO "Permission" ("id", "key", "name", "description", "module", "action", "createdAt")
SELECT
  substr(md5("key"), 1, 8) || '-' || substr(md5("key"), 9, 4) || '-' ||
  substr(md5("key"), 13, 4) || '-' || substr(md5("key"), 17, 4) || '-' ||
  substr(md5("key"), 21, 12),
  "key", "name", "description", "module", "action", CURRENT_TIMESTAMP
FROM definitions
ON CONFLICT ("key") DO NOTHING;

-- Restore the catalog grants expected by the application for existing
-- organization roles. New organizations receive these through provisioning.
INSERT INTO "RolePermission" ("roleId", "permissionId", "createdAt")
SELECT r."id", p."id", CURRENT_TIMESTAMP
FROM "Role" r
JOIN "Permission" p ON p."key" IN (
  'employees.view', 'employees.create', 'employees.update', 'employees.deactivate',
  'attendance.view', 'attendance.manage', 'attendance.report',
  'vendors.view', 'vendors.manage', 'roles.manage', 'settings.organization.view',
  'settings.organization.update', 'settings.attendance.manage', 'settings.leave.manage',
  'settings.payroll.manage', 'settings.hr.manage', 'settings.roles.manage'
)
WHERE r."scope" = 'ORGANIZATION'
  AND r."organizationId" IS NOT NULL
  AND r."key" = 'org_admin'
ON CONFLICT ("roleId", "permissionId") DO NOTHING;

INSERT INTO "RolePermission" ("roleId", "permissionId", "createdAt")
SELECT r."id", p."id", CURRENT_TIMESTAMP
FROM "Role" r
JOIN "Permission" p ON p."key" IN (
  'employees.view', 'employees.create', 'employees.update', 'employees.deactivate',
  'attendance.view', 'attendance.manage', 'attendance.report',
  'vendors.view', 'vendors.manage', 'settings.organization.view',
  'settings.attendance.manage', 'settings.leave.manage', 'settings.payroll.manage',
  'settings.hr.manage'
)
WHERE r."scope" = 'ORGANIZATION'
  AND r."organizationId" IS NOT NULL
  AND r."key" = 'hr_manager'
ON CONFLICT ("roleId", "permissionId") DO NOTHING;

INSERT INTO "RolePermission" ("roleId", "permissionId", "createdAt")
SELECT r."id", p."id", CURRENT_TIMESTAMP
FROM "Role" r
JOIN "Permission" p ON p."key" IN (
  'employees.view', 'attendance.view', 'attendance.checkin', 'attendance.checkout'
)
WHERE r."scope" = 'ORGANIZATION'
  AND r."organizationId" IS NOT NULL
  AND r."key" = 'employee'
ON CONFLICT ("roleId", "permissionId") DO NOTHING;

INSERT INTO "RolePermission" ("roleId", "permissionId", "createdAt")
SELECT r."id", p."id", CURRENT_TIMESTAMP
FROM "Role" r
JOIN "Permission" p ON p."key" IN (
  'platform.tenants.view', 'platform.tenants.manage', 'platform.plans.manage',
  'platform.users.view', 'platform.users.manage', 'platform.documents.view'
)
WHERE r."scope" = 'PLATFORM'
  AND r."organizationId" IS NULL
  AND r."key" = 'platform_admin'
ON CONFLICT ("roleId", "permissionId") DO NOTHING;