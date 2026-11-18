require('dotenv').config({ path: '../../.env' });
const { PrismaClient } = require('@prisma/client');
const { hashPassword } = require('./dist/auth/crypto');
const p = new PrismaClient();

const PLATFORM_PERMISSIONS = [
  { key: 'platform.users.view', name: 'View platform users', module: 'platform', action: 'users.view' },
  { key: 'platform.users.manage', name: 'Manage platform users', module: 'platform', action: 'users.manage' },
  { key: 'platform.tenants.view', name: 'View tenants', module: 'platform', action: 'tenants.view' },
  { key: 'platform.tenants.manage', name: 'Manage tenants', module: 'platform', action: 'tenants.manage' },
  { key: 'platform.audit.view', name: 'View platform audit', module: 'platform', action: 'audit.view' },
];

const PERMISSIONS = [
  { key: 'employees.create', name: 'Create employees', module: 'employees', action: 'create' },
  { key: 'employees.update', name: 'Update employees', module: 'employees', action: 'update' },
  { key: 'employees.deactivate', name: 'Deactivate employees', module: 'employees', action: 'deactivate' },
  { key: 'attendance.view', name: 'View attendance', module: 'attendance', action: 'view' },
  { key: 'attendance.checkin', name: 'Check in', module: 'attendance', action: 'checkin' },
  { key: 'attendance.checkout', name: 'Check out', module: 'attendance', action: 'checkout' },
  { key: 'attendance.manage', name: 'Manage attendance', module: 'attendance', action: 'manage' },
  { key: 'attendance.report', name: 'Attendance reports', module: 'attendance', action: 'report' },
  { key: 'leave.view', name: 'View leave', module: 'leave', action: 'view' },
  { key: 'leave.request', name: 'Request leave', module: 'leave', action: 'request' },
  { key: 'leave.approve', name: 'Approve leave', module: 'leave', action: 'approve' },
  { key: 'leave.cancel', name: 'Cancel leave', module: 'leave', action: 'cancel' },
  { key: 'leave.manage.types', name: 'Manage leave types', module: 'leave', action: 'manage.types' },
  { key: 'leave.manage.balances', name: 'Manage leave balances', module: 'leave', action: 'manage.balances' },
];

async function main() {
  const email = process.env.DEV_USER_EMAIL || 'dev@hrm.local';
  const password = process.env.DEV_USER_PASSWORD;
  if (!password) {
    console.error('DEV_USER_PASSWORD is required');
    process.exit(1);
  }
  const orgName = process.env.DEV_ORG_NAME || 'Development Organization';
  const orgSlug = process.env.DEV_ORG_SLUG || 'dev-org';

  const org = await p.organization.upsert({
    where: { slug: orgSlug },
    update: { name: orgName },
    create: { name: orgName, slug: orgSlug, status: 'ACTIVE' },
  });

  const role = await p.role.upsert({
    where: { organizationId_key: { organizationId: org.id, key: 'org_admin' } },
    update: { name: 'Organization Admin', isSystem: true },
    create: { name: 'Organization Admin', key: 'org_admin', scope: 'ORGANIZATION', organizationId: org.id, isSystem: true },
  });

  let platformRole = await p.role.findFirst({ where: { key: 'platform_admin', scope: 'PLATFORM', organizationId: null } });
  if (!platformRole) {
    platformRole = await p.role.create({ data: { name: 'Platform Admin', key: 'platform_admin', scope: 'PLATFORM', isSystem: true } });
  }

  for (const perm of PERMISSIONS) {
    await p.permission.upsert({
      where: { key: perm.key },
      update: { name: perm.name, module: perm.module, action: perm.action },
      create: perm,
    });
  }

  const permissions = await p.permission.findMany({ where: { key: { in: PERMISSIONS.map((x) => x.key) } } });
  await p.rolePermission.createMany({
    data: permissions.map((perm) => ({ roleId: role.id, permissionId: perm.id })),
    skipDuplicates: true,
  });

  for (const perm of PLATFORM_PERMISSIONS) {
    await p.permission.upsert({
      where: { key: perm.key },
      update: { name: perm.name, module: perm.module, action: perm.action },
      create: perm,
    });
  }
  const platformPermissions = await p.permission.findMany({ where: { key: { in: PLATFORM_PERMISSIONS.map((x) => x.key) } } });
  // The existing platform_admin role may be missing newly-introduced permissions
  // (e.g. platform.users.*). Attach them so the demo provisioning safety check
  // matches, without removing any existing permission.
  await p.rolePermission.createMany({
    data: platformPermissions.map((perm) => ({ roleId: platformRole.id, permissionId: perm.id })),
    skipDuplicates: true,
  });

  const passwordHash = hashPassword(password);
  const user = await p.user.upsert({
    where: { email },
    update: { passwordHash, isActive: true, platformRoleId: platformRole.id },
    create: {
      email,
      passwordHash,
      firstName: 'Dev',
      lastName: 'User',
      isActive: true,
      platformRoleId: platformRole.id,
    },
  });

  await p.organizationMembership.upsert({
    where: { userId_organizationId: { userId: user.id, organizationId: org.id } },
    update: { roleId: role.id, isActive: true },
    create: { userId: user.id, organizationId: org.id, roleId: role.id, isActive: true },
  });

  console.log(`Development account ready: ${email}`);
  console.log(`Organization: ${org.name} (${org.slug})`);
  console.log('Permissions: ' + PERMISSIONS.map((x) => x.key).join(', '));
}

main()
  .catch((e) => { console.error('Failed to create development account:', e.message); process.exit(1); })
  .finally(() => p.$disconnect());

