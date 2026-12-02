import { config } from 'dotenv';
import { PrismaClient } from '@prisma/client';
import { resolve } from 'node:path';
import { readFileSync } from 'node:fs';

const apiRoot = resolve(__dirname, '..', '..');
config({ path: resolve(apiRoot, '..', '..', '.env') });
const demoConfig = config({ path: resolve(apiRoot, '.env.demo-subscriptions.local'), override: true });
if (demoConfig.error) throw new Error('Enterprise Demo 2 local API config is unavailable.');
const target = new URL(process.env.DATABASE_URL ?? '');
if (process.env.NODE_ENV !== 'development' || process.env.ALLOW_PEOPLE_PILOT_DEMO_SEED !== 'YES' || !['localhost', '127.0.0.1', '[::1]'].includes(target.hostname) || decodeURIComponent(target.pathname.replace(/^\/+/, '')).toLowerCase() !== 'hrm_demo_subscriptions') throw new Error('HTTP login verification is restricted to the authorized loopback demo database.');

const prisma = new PrismaClient();
const port = Number(process.env.DEMO_API_PORT ?? 4000);
if (!Number.isInteger(port) || ![4000, 4001].includes(port)) throw new Error('DEMO_API_PORT must be 4000 or 4001.');
const api = `http://127.0.0.1:${port}/auth/login`;
const userAgent = 'enterprise-demo-2-http-login-verification';
const accounts = [
  { heading: 'Organization Admin', email: 'enterprise2-admin@peoplepilot.local', role: 'org_admin' },
  { heading: 'HR Manager', email: 'enterprise2-hr@peoplepilot.local', role: 'hr_manager' },
  { heading: 'Employee', email: 'enterprise2-employee@peoplepilot.local', role: 'employee' },
] as const;

function localPassword(heading: string) {
  const report = readFileSync(resolve(apiRoot, 'ENTERPRISE_DEMO_2_LOCAL_CREDENTIALS.md'), 'utf8');
  const section = report.split(/^## /m).find((part) => new RegExp(`^${heading}\\r?$`, 'm').test(part.split(/\r?\n/, 1)[0] ?? ''));
  const password = section?.match(/^Password: `([^`]+)`$/m)?.[1];
  if (!password || password.length < 32) throw new Error(`Protected local ${heading} credential is missing.`);
  return password;
}

function requireCondition(value: unknown, message: string): asserts value {
  if (!value) throw new Error(message);
}

async function main() {
  const startedAt = new Date(Date.now() - 1000);
  const results: Array<{ email: string; role: string; organization: string; accessCookie: boolean; refreshCookie: boolean; invalidPasswordRejected: boolean; sessionCreated: boolean }> = [];
  try {
    for (const account of accounts) {
      const password = localPassword(account.heading);
      const response = await fetch(api, { method: 'POST', headers: { origin: 'http://localhost:3000', 'content-type': 'application/json', 'user-agent': userAgent }, body: JSON.stringify({ email: account.email, password, rememberMe: true }) });
      requireCondition(response.ok, `HTTP login failed for ${account.email} with status ${response.status}.`);
      const login = await response.json() as { role?: string; organization?: { id: string; slug: string } | null; permissions?: string[] };
      requireCondition(login.role === account.role && login.organization?.slug === 'enterprise-demo-2' && Array.isArray(login.permissions), `Role or tenant mismatch for ${account.email}.`);
      const cookies = response.headers.getSetCookie().map((cookie) => cookie.split(';', 1)[0] ?? '');
      const accessCookie = cookies.some((cookie) => cookie.startsWith('access_token='));
      const refreshCookie = cookies.some((cookie) => cookie.startsWith('refresh_token='));
      requireCondition(accessCookie && refreshCookie, `HTTP session cookies were not issued for ${account.email}.`);
      requireCondition(login.permissions.every((permission) => !permission.startsWith('platform.')), `Tenant account ${account.email} received platform permissions.`);
      if (account.role === 'employee') requireCondition(login.permissions.length === 11 && login.permissions.every((permission) => ['employees.view', 'attendance.view', 'attendance.checkin', 'attendance.checkout', 'leave.view', 'leave.request', 'documents.self', 'training.self', 'helpdesk.self', 'assets.self', 'ai.chat'].includes(permission)), 'Employee permission scope differs from the self-service allowlist.');
      const invalid = await fetch(api, { method: 'POST', headers: { origin: 'http://localhost:3000', 'content-type': 'application/json', 'user-agent': userAgent }, body: JSON.stringify({ email: account.email, password: `${password}wrong`, rememberMe: true }) });
      requireCondition(invalid.status === 401, `An incorrect password was not rejected with 401 for ${account.email}.`);

      const user = await prisma.user.findUnique({ where: { email: account.email }, select: { id: true } });
      requireCondition(user, `Database account ${account.email} is missing.`);
      const session = await prisma.session.findFirst({ where: { userId: user.id, organizationId: login.organization.id, userAgent, createdAt: { gte: startedAt }, revokedAt: null }, select: { id: true } });
      requireCondition(session, `A live tenant session was not persisted for ${account.email}.`);
      results.push({ email: account.email, role: login.role, organization: login.organization.slug, accessCookie, refreshCookie, invalidPasswordRejected: true, sessionCreated: true });
    }
    console.log(JSON.stringify({ verified: true, database: 'hrm_demo_subscriptions', api: `loopback:${port}/auth/login`, accounts: results }));
  } finally {
    await prisma.session.updateMany({ where: { userAgent, createdAt: { gte: startedAt }, revokedAt: null }, data: { revokedAt: new Date() } });
    await prisma.$disconnect();
  }
}

main().catch((error: unknown) => {
  console.error(error instanceof Error ? `Enterprise Demo 2 HTTP login verification failed: ${error.message}` : 'Enterprise Demo 2 HTTP login verification failed.');
  process.exitCode = 1;
});
