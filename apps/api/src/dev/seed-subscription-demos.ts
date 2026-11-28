import { config } from 'dotenv';
import { resolve } from 'node:path';
import { AttendanceSource, AttendanceStatus, DocumentCategory, EmploymentType, Prisma, PrismaClient, RoleScope, VendorStatus } from '@prisma/client';
import { hashPassword, verifyPassword } from '../auth/crypto';

config({ path: resolve(__dirname, '..', '..', '.env.demo-subscriptions.local') });
config({ path: resolve(__dirname, '..', '..', '..', '..', '.env') });

const prisma = new PrismaClient();
const DEMOS = [
  {
    key: 'professional', name: 'Professional Demo Organization', slug: 'people-pilot-professional-demo',
    plan: 'professional', maxUsers: 10, flat: 139900, perUser: 4500,
    modules: ['dashboard', 'employees', 'attendance', 'leave', 'recruitment', 'payroll', 'reports', 'settings'],
    locationRequired: false,
    identities: [
      ['org_admin', 'DEMO_PROFESSIONAL_ADMIN_EMAIL', 'DEMO_PROFESSIONAL_ADMIN_PASSWORD', 'Demo Professional', 'Admin', 'PP-ADMIN'],
      ['hr_manager', 'DEMO_PROFESSIONAL_HR_EMAIL', 'DEMO_PROFESSIONAL_HR_PASSWORD', 'Demo Professional', 'HR', 'PP-HR'],
      ['employee', 'DEMO_PROFESSIONAL_EMPLOYEE_EMAIL', 'DEMO_PROFESSIONAL_EMPLOYEE_PASSWORD', 'Demo Professional', 'Employee', 'PP-EMPLOYEE'],
    ],
  },
  {
    key: 'enterprise', name: 'Enterprise Demo Organization', slug: 'people-pilot-enterprise-demo',
    plan: 'enterprise', maxUsers: 50, flat: 279900, perUser: 5900,
    modules: ['dashboard', 'employees', 'attendance', 'leave', 'recruitment', 'payroll', 'reports', 'settings', 'vendors', 'documents', 'ai-reporting', 'advanced-analytics'],
    locationRequired: true,
    identities: [
      ['org_admin', 'DEMO_ENTERPRISE_ADMIN_EMAIL', 'DEMO_ENTERPRISE_ADMIN_PASSWORD', 'Demo Enterprise', 'Admin', 'PE-ADMIN'],
      ['hr_manager', 'DEMO_ENTERPRISE_HR_EMAIL', 'DEMO_ENTERPRISE_HR_PASSWORD', 'Demo Enterprise', 'HR', 'PE-HR'],
      ['employee', 'DEMO_ENTERPRISE_EMPLOYEE_EMAIL', 'DEMO_ENTERPRISE_EMPLOYEE_PASSWORD', 'Demo Enterprise', 'Employee', 'PE-EMPLOYEE'],
    ],
  },
] as const;

const HR_PERMISSIONS = [
  'employees.view', 'employees.create', 'employees.update', 'employees.deactivate',
  'attendance.view', 'attendance.manage', 'attendance.report', 'leave.view', 'leave.request',
  'leave.approve', 'leave.manage.balances', 'leave.manage.types', 'recruitment.view.dashboard',
  'recruitment.view.job-openings', 'recruitment.manage.job-openings', 'recruitment.view.candidates',
  'recruitment.manage.candidates', 'recruitment.view.applications', 'recruitment.manage.applications',
  'recruitment.view.interviews', 'recruitment.manage.interviews', 'recruitment.view.offers',
  'payroll.view', 'payroll.manage.salary', 'payroll.manage.periods', 'payroll.calculate', 'payroll.review',
  'vendors.view', 'vendors.manage', 'documents.self', 'documents.view', 'documents.upload',
  'documents.review', 'documents.requirements.manage', 'documents.sensitive.view',
] as const;
const EMPLOYEE_PERMISSIONS = ['employees.view', 'attendance.view', 'attendance.checkin', 'attendance.checkout', 'leave.view', 'leave.request', 'documents.self'] as const;

class SeedSafetyError extends Error {}
function required(key: string) {
  const value = process.env[key]?.trim();
  if (!value) throw new SeedSafetyError(`Missing ${key} in apps/api/.env.demo-subscriptions.local`);
  return value;
}
function validateTarget() {
  if (process.env.NODE_ENV !== 'development') throw new SeedSafetyError('Demo seeding requires NODE_ENV=development.');
  if (!process.env.DATABASE_URL) throw new SeedSafetyError('DATABASE_URL is required.');
  const url = new URL(process.env.DATABASE_URL);
  const database = decodeURIComponent(url.pathname.replace(/^\/+/, '')).toLowerCase();
  if (!['localhost', '127.0.0.1', '[::1]'].includes(url.hostname) || database === 'hrm_dev' || /prod|production/.test(database)) {
    throw new SeedSafetyError('Refusing to seed a remote, production-like, or hrm_dev database. Use a separate local demo database.');
  }
  if (process.env.ALLOW_PEOPLE_PILOT_DEMO_SEED !== 'YES') throw new SeedSafetyError('Set ALLOW_PEOPLE_PILOT_DEMO_SEED=YES only after reviewing DATABASE_URL and confirming it is a disposable local development database.');
}

async function ensureRole(tx: Prisma.TransactionClient, organizationId: string, key: string, permissions: readonly string[]) {
  const found = await tx.role.findFirst({ where: { organizationId, key }, include: { permissions: { include: { permission: true } } } });
  const expected = [...permissions].sort();
  if (found) {
    const assigned = found.permissions.map((row) => row.permission.key).sort();
    if (assigned.some((p) => !expected.includes(p))) throw new SeedSafetyError(`The ${key} role has permissions outside the demo allowlist; refusing to alter it.`);
    const missing = expected.filter((p) => !assigned.includes(p));
    if (missing.length) {
      const records = await tx.permission.findMany({ where: { key: { in: missing } }, select: { key: true, id: true } });
      if (records.length !== missing.length) throw new SeedSafetyError(`Required permissions are missing: ${missing.filter((p) => !records.some((r) => r.key === p)).join(', ')}`);
      await tx.rolePermission.createMany({ data: records.map((p) => ({ roleId: found.id, permissionId: p.id })), skipDuplicates: true });
    }
    return found;
  }
  const records = await tx.permission.findMany({ where: { key: { in: expected } }, select: { key: true, id: true } });
  if (records.length !== expected.length) throw new SeedSafetyError(`Required permissions are missing for ${key}. Run the project's normal permission bootstrap first.`);
  const role = await tx.role.create({ data: { organizationId, key, scope: RoleScope.ORGANIZATION, name: key === 'org_admin' ? 'Organization Admin' : key === 'hr_manager' ? 'HR Manager' : 'Employee', isSystem: true, description: 'People Pilot demo role' } });
  await tx.rolePermission.createMany({ data: records.map((p) => ({ roleId: role.id, permissionId: p.id })) });
  return role;
}

async function ensureAccount(tx: Prisma.TransactionClient, orgId: string, roleId: string, identity: readonly [string, string, string, string, string, string], departmentId: string, designationId: string, managerId: string | null) {
  const [roleKey, emailKey, passwordKey, firstName, lastName, employeeId] = identity;
  const email = required(emailKey).toLowerCase();
  const password = required(passwordKey);
  if (!/^[^\s@]+@peoplepilot\.local$/.test(email) || password.length < 32) throw new SeedSafetyError(`${emailKey} must be a peoplepilot.local address and passwords must be at least 32 characters.`);
  let user = await tx.user.findUnique({ where: { email }, include: { memberships: true } });
  let created = false;
  if (user) {
    const membership = user.memberships[0];
    if (!user.isActive || user.deletedAt || !user.passwordHash || !verifyPassword(password, user.passwordHash) || user.platformRoleId || user.memberships.length !== 1 || !membership?.isActive || membership.organizationId !== orgId || membership.roleId !== roleId) {
      throw new SeedSafetyError(`Existing ${roleKey} account ${email} differs from the configured demo identity; no changes made.`);
    }
  } else {
    user = await tx.user.create({ data: { email, passwordHash: hashPassword(password), firstName, lastName, emailVerified: true, isActive: true }, include: { memberships: true } });
    await tx.organizationMembership.create({ data: { userId: user.id, organizationId: orgId, roleId, isActive: true } });
    created = true;
  }
  if (!user) throw new SeedSafetyError(`Unable to resolve configured demo account ${email}.`);
  const profile = await tx.employeeProfile.findFirst({ where: { organizationId: orgId, userId: user.id, deletedAt: null } });
  if (profile) {
    if (profile.employeeId !== employeeId) throw new SeedSafetyError(`Existing ${email} employee profile does not match ${employeeId}.`);
    return { user, profile, created };
  }
  const newProfile = await tx.employeeProfile.create({ data: { organizationId: orgId, userId: user.id, employeeId, departmentId, designationId, hireDate: new Date(Date.UTC(new Date().getUTCFullYear() - 1, 0, 15)), employmentType: EmploymentType.FULL_TIME, managerId } });
  return { user, profile: newProfile, created };
}

async function ensurePlan(tx: Prisma.TransactionClient, demo: typeof DEMOS[number]) {
  const plan = await tx.subscriptionPlan.findFirst({ where: { key: demo.plan, isActive: true, product: { slug: 'hrm', isActive: true } }, include: { prices: { where: { isActive: true, billingInterval: 'MONTHLY', currency: 'INR' }, orderBy: { version: 'desc' } } } });
  if (!plan || !plan.prices.some((price) => price.amountMinor === demo.flat)) throw new SeedSafetyError(`The active ${demo.plan} plan with INR ${demo.flat / 100} flat monthly price is not configured; use Super Admin plan setup first.`);
  const entitlements = plan.entitlements as Record<string, unknown> | null;
  const actualModules = Array.isArray(entitlements?.modules) ? [...entitlements.modules].sort() : [];
  const expectedModules = [...demo.modules].sort();
  if (entitlements?.maxUsers !== demo.maxUsers || entitlements?.perUserMonthlyFeeMinor !== demo.perUser || entitlements?.attendanceLocationRequired !== demo.locationRequired || JSON.stringify(actualModules) !== JSON.stringify(expectedModules)) {
    throw new SeedSafetyError(`The existing ${demo.plan} plan configuration does not match the requested demo entitlements. No plan values will be overwritten.`);
  }
  return { plan, price: plan.prices.find((price) => price.amountMinor === demo.flat)! };
}

async function seedDemo(tx: Prisma.TransactionClient, demo: typeof DEMOS[number]) {
    const found = await tx.organization.findUnique({ where: { slug: demo.slug } });
    if (found && (found.name !== demo.name || found.status !== 'ACTIVE')) throw new SeedSafetyError(`Reserved organization ${demo.slug} already exists with different state.`);
    const organization = found ?? await tx.organization.create({ data: { name: demo.name, slug: demo.slug, status: 'ACTIVE' } });
    const permissions = await tx.permission.findMany({ select: { key: true, id: true } });
    const adminPermissions = permissions.filter((p) => !p.key.startsWith('platform.')).map((p) => p.key);
    const adminRole = await ensureRole(tx, organization.id, 'org_admin', adminPermissions);
    const hrRole = await ensureRole(tx, organization.id, 'hr_manager', HR_PERMISSIONS);
    const employeeRole = await ensureRole(tx, organization.id, 'employee', EMPLOYEE_PERMISSIONS);

    const department = await tx.department.upsert({ where: { organizationId_code: { organizationId: organization.id, code: 'DEMO-OPS' } }, create: { organizationId: organization.id, code: 'DEMO-OPS', name: 'Demo Operations', description: 'Fictional sample department' }, update: {} });
    const designation = await tx.designation.upsert({ where: { organizationId_code: { organizationId: organization.id, code: 'DEMO-TEAM' } }, create: { organizationId: organization.id, code: 'DEMO-TEAM', name: 'Demo Team Member', departmentId: department.id, level: 1 }, update: {} });
    const roles = new Map([['org_admin', adminRole.id], ['hr_manager', hrRole.id], ['employee', employeeRole.id]]);
    const results: Array<{ email: string; created: boolean }> = [];
    let adminProfileId: string | null = null;
    let hrProfileId: string | null = null;
    let admin: Awaited<ReturnType<typeof ensureAccount>> | null = null;
    let employee: Awaited<ReturnType<typeof ensureAccount>> | null = null;
    for (const identity of demo.identities) {
      const managerId = identity[0] === 'org_admin' ? null : identity[0] === 'hr_manager' ? adminProfileId : hrProfileId;
      const result = await ensureAccount(tx, organization.id, roles.get(identity[0])!, identity, department.id, designation.id, managerId);
      if (identity[0] === 'org_admin') { adminProfileId = result.profile.id; admin = result; }
      if (identity[0] === 'hr_manager') hrProfileId = result.profile.id;
      if (identity[0] === 'employee') employee = result;
      results.push({ email: required(identity[1]).toLowerCase(), created: result.created });
    }
    if (admin && employee) {
      const attendanceDay = new Date(); attendanceDay.setDate(attendanceDay.getDate() - 1); attendanceDay.setHours(0, 0, 0, 0);
      await tx.attendanceRecord.upsert({ where: { organizationId_employeeProfileId_date: { organizationId: organization.id, employeeProfileId: employee.profile.id, date: attendanceDay } }, create: { organizationId: organization.id, employeeProfileId: employee.profile.id, date: attendanceDay, checkInAt: new Date(attendanceDay.getTime() + 9 * 60 * 60_000), checkInLatitude: demo.locationRequired ? 19.076 : null, checkInLongitude: demo.locationRequired ? 72.8777 : null, status: AttendanceStatus.PRESENT, source: AttendanceSource.IMPORT, notes: 'Fictional imported sample attendance; not a self-service check-in.' }, update: {} });
      const leaveType = await tx.leaveType.upsert({ where: { organizationId_code: { organizationId: organization.id, code: 'DEMO-VAC' } }, create: { organizationId: organization.id, code: 'DEMO-VAC', name: 'Demo Annual Leave', annualEntitlementDays: 18, advanceNoticeDays: 1 }, update: {} });
      const leaveStart = new Date('2026-12-14T00:00:00.000Z');
      const leaveExists = await tx.leaveApplication.findFirst({ where: { organizationId: organization.id, employeeProfileId: employee.profile.id, leaveTypeId: leaveType.id, startDate: leaveStart } });
      if (!leaveExists) await tx.leaveApplication.create({ data: { organizationId: organization.id, employeeProfileId: employee.profile.id, leaveTypeId: leaveType.id, startDate: leaveStart, endDate: new Date('2026-12-15T00:00:00.000Z'), daysRequested: 2, reason: 'Fictional sample leave request' } });

      const job = await tx.jobOpening.upsert({ where: { organizationId_slug: { organizationId: organization.id, slug: `${demo.key}-demo-operations-coordinator` } }, create: { organizationId: organization.id, slug: `${demo.key}-demo-operations-coordinator`, title: 'Demo Operations Coordinator', description: 'Fictional sample recruitment role.', location: 'Remote', departmentId: department.id, designationId: designation.id, vacancyCount: 1, status: 'OPEN', isPublished: true }, update: {} });
      const candidate = await tx.candidate.upsert({ where: { organizationId_email: { organizationId: organization.id, email: `candidate.${demo.key}@example.test` } }, create: { organizationId: organization.id, firstName: 'Taylor', lastName: demo.key === 'enterprise' ? 'Enterprise' : 'Professional', email: `candidate.${demo.key}@example.test`, source: 'DEMO_SEED', currentTitle: 'Operations Associate', experienceYears: 3, skills: ['Operations', 'Reporting'] }, update: {} });
      await tx.jobApplication.upsert({ where: { candidateId_jobOpeningId: { candidateId: candidate.id, jobOpeningId: job.id } }, create: { organizationId: organization.id, candidateId: candidate.id, jobOpeningId: job.id, stage: 'SCREENING', appliedAt: new Date('2026-01-15T00:00:00.000Z'), movedAt: new Date('2026-01-17T00:00:00.000Z'), recruiterId: admin.user.id, notes: 'Fictional demo application.' }, update: {} });

      const periodStart = new Date('2026-05-01T00:00:00.000Z');
      const periodEnd = new Date('2026-05-31T00:00:00.000Z');
      const salary = await tx.salaryStructure.upsert({ where: { organizationId_name: { organizationId: organization.id, name: 'Demo Monthly Salary' } }, create: { organizationId: organization.id, name: 'Demo Monthly Salary', currency: 'INR', monthlyBaseSalary: 50000 }, update: {} });
      const period = await tx.payrollPeriod.upsert({ where: { organizationId_startDate_endDate: { organizationId: organization.id, startDate: periodStart, endDate: periodEnd } }, create: { organizationId: organization.id, startDate: periodStart, endDate: periodEnd, status: 'DRAFT', createdById: admin.user.id }, update: {} });
      await tx.payrollRecord.upsert({ where: { payrollPeriodId_employeeProfileId: { payrollPeriodId: period.id, employeeProfileId: employee.profile.id } }, create: { organizationId: organization.id, payrollPeriodId: period.id, employeeProfileId: employee.profile.id, salaryStructureId: salary.id, currency: 'INR', monthlyBaseSalary: 50000, basePay: 50000, grossEarnings: 50000, totalDeductions: 0, netPay: 50000, unpaidDays: 0, calculationDetails: { sample: true, notice: 'Fictional non-finalized payroll data' } }, update: {} });
    }
    if (admin && employee && demo.key === 'enterprise') {
      await tx.vendor.upsert({ where: { organizationId_email: { organizationId: organization.id, email: 'vendor@enterprise-demo.example.test' } }, create: { organizationId: organization.id, vendorName: 'Demo Northstar Services', category: 'IT Services', contactPerson: 'Jordan Sample', email: 'vendor@enterprise-demo.example.test', status: VendorStatus.ACTIVE, rating: 4.5, description: 'Fictional vendor record for local demos.', createdById: admin.user.id }, update: {} });
      const documentType = await tx.documentType.upsert({ where: { organizationId_key: { organizationId: organization.id, key: 'demo-identity-proof' } }, create: { organizationId: organization.id, key: 'demo-identity-proof', name: 'Demo Identity Proof', category: DocumentCategory.PERSONAL, description: 'Fictional document checklist entry; no file is attached.', isActive: true, employeeCanUpload: true }, update: {} });
      await tx.employeeDocument.upsert({ where: { organizationId_employeeProfileId_documentTypeId: { organizationId: organization.id, employeeProfileId: employee.profile.id, documentTypeId: documentType.id } }, create: { organizationId: organization.id, employeeProfileId: employee.profile.id, documentTypeId: documentType.id }, update: {} });
    }
    const { plan, price } = await ensurePlan(tx, demo);
    const existingSubscription = await tx.tenantSubscription.findUnique({ where: { organizationId: organization.id } });
    const snapshot = { modules: [...demo.modules], maxUsers: demo.maxUsers, perUserMonthlyFeeMinor: demo.perUser, attendanceLocationRequired: demo.locationRequired };
    if (existingSubscription) {
      if (existingSubscription.planId !== plan.id || existingSubscription.priceId !== price.id || existingSubscription.status !== 'TRIAL') throw new SeedSafetyError(`${demo.name} already has a non-demo or differently configured subscription; refusing to replace it.`);
    } else {
      await tx.tenantSubscription.create({ data: { organizationId: organization.id, planId: plan.id, priceId: price.id, status: 'TRIAL', startsAt: new Date(), trialEndsAt: new Date(Date.UTC(new Date().getUTCFullYear() + 1, 0, 1)), entitlements: snapshot } });
    }
  return { name: organization.name, created: !found, accounts: results };
}

async function main() {
  validateTarget();
  const results = await prisma.$transaction(async (tx) => {
    const seeded = [];
    for (const demo of DEMOS) seeded.push(await seedDemo(tx, demo));
    return seeded;
  }, { timeout: 30_000 });
  for (const demo of results) {
    console.log(`${demo.name}: ${demo.created ? 'created' : 'already existed'}`);
    for (const account of demo.accounts) console.log(`  ${account.created ? 'created' : 'already existed'}: ${account.email}`);
  }
  console.log('Subscriptions are non-billing TRIAL records; no payment was created or verified.');
}
main().catch((error: unknown) => {
  if (error instanceof SeedSafetyError) console.error(`Demo seeding stopped safely: ${error.message}`);
  else console.error(`Demo seeding failed (${error instanceof Error ? error.name : 'UnknownError'}); transaction rolled back.`);
  process.exitCode = 1;
}).finally(async () => prisma.$disconnect());
