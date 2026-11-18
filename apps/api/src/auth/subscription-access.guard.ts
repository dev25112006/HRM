import { CanActivate, ExecutionContext, ForbiddenException, Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { getSubscriptionLifecycle } from './subscription-lifecycle';

@Injectable()
export class SubscriptionAccessGuard implements CanActivate {
  constructor(private readonly prisma: PrismaService) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest();
    const organizationId = request.user?.orgId as string | null | undefined;
    if (!organizationId) return true;

    const path = String(request.path ?? '');
    const billingRoutes = [
      '/subscriptions/current', '/subscriptions/plans', '/subscriptions/history', '/subscriptions/payments', '/subscriptions/checkout',
      '/api/v1/subscriptions/checkout',
    ];
    if (billingRoutes.some((route) => path === route || path.endsWith(route))) return true;

    const subscription = await this.prisma.tenantSubscription.findUnique({
      where: { organizationId },
      include: { plan: { select: { entitlements: true } } },
    });
    // Keep legacy tenants without subscription rows accessible while they transition.
    if (!subscription) return true;

    const lifecycle = getSubscriptionLifecycle(subscription);
    if (lifecycle.accessRestricted) {
      throw new ForbiddenException({ code: 'SUBSCRIPTION_RESTRICTED', status: lifecycle.effectiveStatus, renewalRequired: lifecycle.renewalRequired, intentionallyPaused: lifecycle.intentionallyPaused, message: 'This organization subscription does not currently allow workspace access.' });
    }

    const moduleByPath: Array<[string, string[]]> = [
      ['/employees', ['employee-management', 'employees']],
      ['/attendance', ['attendance']],
      ['/leave', ['leave', 'leave-basic']],
      ['/recruitment', ['recruitment']],
      ['/payroll', ['payroll', 'payroll-basic']],
      ['/vendors', ['vendors']],
      ['/reports', ['reports', 'advanced-analytics']],
      ['/settings', ['settings']],
    ];
    const features = moduleByPath.find(([prefix]) => path === prefix || path.startsWith(`${prefix}/`))?.[1];
    if (features) {
      const raw = subscription.entitlements ?? subscription.plan.entitlements;
      const entitlements = raw && typeof raw === 'object' && !Array.isArray(raw)
        ? raw as Record<string, unknown>
        : {};
      const modules = entitlements.modules;
      if (Array.isArray(modules) && modules.every((value) => typeof value === 'string') && !features.some((feature) => modules.includes(feature))) {
        throw new ForbiddenException({ code: 'PLAN_FEATURE_UNAVAILABLE', message: 'This feature is not included in the organization plan.' });
      }
    }
    return true;
  }
}
