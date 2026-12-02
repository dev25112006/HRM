import { ExecutionContext, ForbiddenException } from '@nestjs/common';
import { SubscriptionAccessGuard } from './subscription-access.guard';

describe('SubscriptionAccessGuard', () => {
  const context = (path: string, orgId: string | null): ExecutionContext => ({
    switchToHttp: () => ({ getRequest: () => ({ path, user: { orgId } }) }),
  }) as unknown as ExecutionContext;

  it('allows platform sessions and current subscription status reads', async () => {
    const prisma = { tenantSubscription: { findUnique: jest.fn() } };
    const guard = new SubscriptionAccessGuard(prisma as never);
    await expect(guard.canActivate(context('/employees', null))).resolves.toBe(true);
    await expect(guard.canActivate(context('/subscriptions/current', 'org-1'))).resolves.toBe(true);
    await expect(guard.canActivate(context('/subscriptions/checkout', 'org-1'))).resolves.toBe(true);
    expect(prisma.tenantSubscription.findUnique).not.toHaveBeenCalled();
  });

  it('blocks an expired organization subscription', async () => {
    const prisma = { tenantSubscription: { findUnique: jest.fn().mockResolvedValue({ status: 'ACTIVE', endsAt: new Date(Date.now() - 8 * 86_400_000), trialEndsAt: null, entitlements: null, plan: { entitlements: null } }) } };
    const guard = new SubscriptionAccessGuard(prisma as never);
    await expect(guard.canActivate(context('/employees', 'org-1'))).rejects.toThrow(ForbiddenException);
  });

  it('allows overdue workspace access during the configured grace period', async () => {
    const prisma = { tenantSubscription: { findUnique: jest.fn().mockResolvedValue({ status: 'PAST_DUE', endsAt: new Date(Date.now() - 1000), trialEndsAt: null, entitlements: null, plan: { entitlements: null } }) } };
    const guard = new SubscriptionAccessGuard(prisma as never);
    await expect(guard.canActivate(context('/employees', 'org-1'))).resolves.toBe(true);
  });

  it('blocks a module absent from persisted plan entitlements', async () => {
    const prisma = { tenantSubscription: { findUnique: jest.fn().mockResolvedValue({ status: 'ACTIVE', endsAt: null, trialEndsAt: null, entitlements: { modules: ['attendance'] }, plan: { entitlements: null } }) } };
    const guard = new SubscriptionAccessGuard(prisma as never);
    await expect(guard.canActivate(context('/payroll/periods', 'org-1'))).rejects.toThrow(ForbiddenException);
  });

  it.each([
    ['/training/me', 'training-development', 'trainingDevelopment'],
    ['/helpdesk/me', 'employee-helpdesk', 'employeeHelpdesk'],
    ['/assets/me', 'asset-management', 'assetManagement'],
    ['/ai/chat', 'ai-reporting', 'aiChatbot'],
  ])('blocks Professional access to %s when its feature flag is disabled', async (path, module, flag) => {
    const prisma = { tenantSubscription: { findUnique: jest.fn().mockResolvedValue({ status: 'ACTIVE', endsAt: null, trialEndsAt: null, entitlements: { modules: ['all'] }, plan: { entitlements: { [flag]: false } } }) } };
    const guard = new SubscriptionAccessGuard(prisma as never);
    await expect(guard.canActivate(context(path, 'org-professional'))).rejects.toMatchObject({ response: expect.objectContaining({ feature: module }) });
  });

  it.each([
    ['/training/me', 'training-development', 'trainingDevelopment'],
    ['/helpdesk/me', 'employee-helpdesk', 'employeeHelpdesk'],
    ['/assets/me', 'asset-management', 'assetManagement'],
    ['/ai/chat', 'ai-reporting', 'aiChatbot'],
  ])('allows Enterprise access to %s from its feature flag', async (path, _module, flag) => {
    const prisma = { tenantSubscription: { findUnique: jest.fn().mockResolvedValue({ status: 'ACTIVE', endsAt: null, trialEndsAt: null, entitlements: { modules: [] }, plan: { entitlements: { [flag]: true } } }) } };
    const guard = new SubscriptionAccessGuard(prisma as never);
    await expect(guard.canActivate(context(path, 'org-enterprise'))).resolves.toBe(true);
  });

  it.each(['/reports/overview'])('blocks advanced reports for a Professional plan on %s', async (path) => {
    const prisma = { tenantSubscription: { findUnique: jest.fn().mockResolvedValue({ status: 'ACTIVE', endsAt: null, trialEndsAt: null, entitlements: { modules: ['reports'] }, plan: { entitlements: null } }) } };
    const guard = new SubscriptionAccessGuard(prisma as never);
    await expect(guard.canActivate(context(path, 'org-1'))).rejects.toMatchObject({ response: expect.objectContaining({ feature: 'advanced-analytics' }) });
  });

  it.each([
    ['/reports/documents', ['reports'], 'documents'],
    ['/reports/vendors', ['reports'], 'vendors'],
  ])('requires the corresponding enterprise module for %s', async (path, modules, feature) => {
    const prisma = { tenantSubscription: { findUnique: jest.fn().mockResolvedValue({ status: 'ACTIVE', endsAt: null, trialEndsAt: null, entitlements: { modules }, plan: { entitlements: null } }) } };
    const guard = new SubscriptionAccessGuard(prisma as never);
    await expect(guard.canActivate(context(path, 'org-1'))).rejects.toMatchObject({ response: expect.objectContaining({ feature }) });
  });

  it.each([
    ['/reports/overview', ['reports', 'advanced-analytics']],
    ['/reports/documents', ['reports', 'documents']],
    ['/reports/vendors', ['reports', 'vendors']],
  ])('allows the correctly entitled Enterprise report endpoint %s', async (path, modules) => {
    const prisma = { tenantSubscription: { findUnique: jest.fn().mockResolvedValue({ status: 'ACTIVE', endsAt: null, trialEndsAt: null, entitlements: { modules }, plan: { entitlements: null } }) } };
    const guard = new SubscriptionAccessGuard(prisma as never);
    await expect(guard.canActivate(context(path, 'org-enterprise'))).resolves.toBe(true);
    expect(prisma.tenantSubscription.findUnique).toHaveBeenCalledWith(expect.objectContaining({ where: { organizationId: 'org-enterprise' } }));
  });

  it.each([
    ['/employees', 'employees'],
    ['/attendance', 'attendance'],
    ['/leave/apply', 'leave'],
    ['/recruitment', 'recruitment'],
    ['/payroll/periods', 'payroll'],
    ['/vendors', 'vendors'],
    ['/reports', 'reports'],
    ['/settings', 'settings'],
  ])('allows %s when its existing module entitlement is present', async (path, moduleKey) => {
    const prisma = { tenantSubscription: { findUnique: jest.fn().mockResolvedValue({ status: 'ACTIVE', endsAt: null, trialEndsAt: null, entitlements: { modules: [moduleKey] }, plan: { entitlements: null } }) } };
    const guard = new SubscriptionAccessGuard(prisma as never);
    await expect(guard.canActivate(context(path, 'org-1'))).resolves.toBe(true);
  });

  it('preserves legacy access when no subscription exists', async () => {
    const prisma = { tenantSubscription: { findUnique: jest.fn().mockResolvedValue(null) } };
    const guard = new SubscriptionAccessGuard(prisma as never);
    await expect(guard.canActivate(context('/employees', 'org-1'))).resolves.toBe(true);
  });
});
