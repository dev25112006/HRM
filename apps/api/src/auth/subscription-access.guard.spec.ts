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

  it('preserves legacy access when no subscription exists', async () => {
    const prisma = { tenantSubscription: { findUnique: jest.fn().mockResolvedValue(null) } };
    const guard = new SubscriptionAccessGuard(prisma as never);
    await expect(guard.canActivate(context('/employees', 'org-1'))).resolves.toBe(true);
  });
});
