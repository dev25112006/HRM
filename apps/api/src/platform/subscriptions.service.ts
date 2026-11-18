import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { getSubscriptionLifecycle } from '../auth/subscription-lifecycle';

@Injectable()
export class SubscriptionsService {
  constructor(private readonly prisma: PrismaService) {}

  async findOne(orgId: string) {
    const org = await this.prisma.organization.findUnique({
      where: { id: orgId },
      include: { tenantSubscription: true },
    });

    if (!org) throw new NotFoundException('Organization not found');

    return org.tenantSubscription;
  }

  async findCurrent(orgId: string) {
    const subscription = await this.prisma.tenantSubscription.findUnique({
      where: { organizationId: orgId },
      include: { plan: true, price: true },
    });
    if (!subscription) return { subscription: null, usage: null };
    const employeeCount = await this.prisma.employeeProfile.count({ where: { organizationId: orgId, deletedAt: null } });
    const lifecycle = getSubscriptionLifecycle(subscription);
    const snapshot = subscription.entitlements ?? subscription.plan.entitlements;
    const entitlements = snapshot && typeof snapshot === 'object' && !Array.isArray(snapshot)
      ? snapshot as Record<string, unknown>
      : {};
    const rawLimit = entitlements.maxEmployees ?? entitlements.employeeLimit;
    const employeeLimit = typeof rawLimit === 'number' && Number.isSafeInteger(rawLimit) && rawLimit >= 0 ? rawLimit : null;
    return {
      subscription: {
        id: subscription.id,
        organizationId: subscription.organizationId,
        status: lifecycle.effectiveStatus,
        accessRestricted: lifecycle.accessRestricted,
        renewalRequired: lifecycle.renewalRequired,
        intentionallyPaused: lifecycle.intentionallyPaused,
        suspensionReason: subscription.suspensionReason,
        startsAt: subscription.startsAt,
        expiresAt: lifecycle.expiresAt,
        graceEndsAt: lifecycle.graceEndsAt,
        plan: { id: subscription.plan.id, key: subscription.plan.key, name: subscription.plan.name, description: subscription.plan.description, tierRank: subscription.plan.tierRank },
        price: subscription.price ? { id: subscription.price.id, amountMinor: subscription.price.amountMinor, currency: subscription.price.currency, billingInterval: subscription.price.billingInterval } : null,
        entitlements,
      },
      usage: { employeeCount, employeeLimit, isWithinLimit: employeeLimit === null || employeeCount <= employeeLimit },
      daysRemaining: lifecycle.expiresAt ? Math.max(0, Math.ceil((lifecycle.expiresAt.getTime() - Date.now()) / 86_400_000)) : null,
    };
  }

  async availablePlans() {
    const product = await this.prisma.product.findFirst({
      where: { slug: 'hrm', isActive: true },
      include: { plans: { orderBy: [{ tierRank: 'asc' }, { name: 'asc' }], include: { prices: { where: { isActive: true }, orderBy: [{ billingInterval: 'asc' }, { version: 'desc' }] } } } },
    });
    return (product?.plans ?? []).map((plan) => ({ ...plan, prices: plan.prices.filter((price) => price.amountMinor > 0 && price.currency === 'INR' && ['MONTHLY', 'YEARLY'].includes(price.billingInterval)) }));
  }

  async history(orgId: string) {
    return this.prisma.tenantSubscriptionEvent.findMany({
      where: { organizationId: orgId }, orderBy: { createdAt: 'desc' }, take: 100,
      select: { id: true, action: true, oldValues: true, newValues: true, createdAt: true, actor: { select: { firstName: true, lastName: true } } },
    });
  }

  async payments(orgId: string) {
    return this.prisma.commercePayment.findMany({
      where: { order: { organizationId: orgId } }, orderBy: { createdAt: 'desc' }, take: 100,
      select: { id: true, provider: true, providerPaymentId: true, status: true, amountMinor: true, currency: true, verifiedAt: true, createdAt: true, order: { select: { planSnapshot: true, status: true } } },
    });
  }

  async list(params: { status?: string; page?: number; limit?: number }) {
    const where: any = {};

    if (params.status) where.status = params.status;

    return this.prisma.tenantSubscription.findMany({
      where,
      include: { organization: true },
      orderBy: { startsAt: 'desc' },
    });
  }

  async updateStatus(orgId: string, status: string) {
    const org = await this.prisma.organization.findUnique({
      where: { id: orgId },
    });

    if (!org) throw new NotFoundException('Organization not found');

    return this.prisma.tenantSubscription.update({
      where: { organizationId: orgId },
      data: { status: status as any },
    });
  }
}
