const { PrismaClient } = require('@prisma/client');
const p = new PrismaClient();

const PERMISSIONS = [
  { key: 'platform.users.view', name: 'View platform users', module: 'platform', action: 'users.view' },
  { key: 'platform.users.manage', name: 'Manage platform users', module: 'platform', action: 'users.manage' },
];

async function main() {
  for (const perm of PERMISSIONS) {
    await p.permission.upsert({
      where: { key: perm.key },
      update: { name: perm.name, module: perm.module, action: perm.action },
      create: perm,
    });
  }
  console.log('Missing platform permissions ensured.');
  await p.$disconnect();
}
main().catch((e) => { console.error(e.message); process.exit(1); });
