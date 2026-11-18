import { Injectable, BadRequestException, NotFoundException } from '@nestjs/common';
import { SubscriptionStatus } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';

@Injectable()
export class BillingService {
  constructor(private readonly prisma: PrismaService) {}

  async getOrganizationSubscription(organizationId: string) {
    return this.prisma.tenantSubscription.findUnique({
      where: { organizationId },
      include: { plan: true },
    });
  }

  async updateSubscriptionStatus(organizationId: string, status: string) {
    const validStatuses: SubscriptionStatus[] = ['TRIAL', 'ACTIVE', 'PAST_DUE', 'SUSPENDED', 'CANCELLED'];
    if (!(validStatuses as string[]).includes(status)) {
      throw new BadRequestException('Invalid subscription status');
    }

    const subscription = await this.prisma.tenantSubscription.findUnique({ where: { organizationId } });
    if (!subscription) throw new NotFoundException('Subscription not found');

    const previousStatus = subscription.status;
    const updated = await this.prisma.tenantSubscription.update({
      where: { organizationId },
      data: { status: status as SubscriptionStatus },
    });

    return { updated, previousStatus };
  }

  async checkTrialExpiry(organizationId: string) {
    const subscription = await this.prisma.tenantSubscription.findUnique({
      where: { organizationId },
      include: { plan: true },
    });

    if (!subscription || subscription.status !== SubscriptionStatus.TRIAL) return null;

    const trialStart = subscription.startsAt ?? new Date();
    const trialDuration = 30; // default trial length in days
    const trialEnd = new Date(trialStart.getTime() + trialDuration * 24 * 60 * 60 * 1000);
    const now = new Date();

    if (now > trialEnd) {
      return { trialExpired: true, daysOverdue: Math.ceil((now.getTime() - trialEnd.getTime()) / (1000 * 60 * 60 * 24)) };
    }

    const graceEnd = new Date(trialEnd.getTime() + 3 * 24 * 60 * 60 * 1000);
    if (now > graceEnd) {
      return { gracePeriodExceeded: true, daysInGrace: Math.ceil((now.getTime() - graceEnd.getTime()) / (1000 * 60 * 60 * 24)) };
    }

    return { trialDaysRemaining: Math.ceil((trialEnd.getTime() - now.getTime()) / (1000 * 60 * 60 * 24)) };
  }
}