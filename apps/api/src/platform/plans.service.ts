import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';

@Injectable()
export class PlansService {
  constructor(private readonly prisma: PrismaService) {}

  async findAll() {
    const product = await this.prisma.product.findFirst({ where: { slug: 'hrm' }, include: { plans: { orderBy: [{ tierRank: 'asc' }, { name: 'asc' }], include: { prices: { orderBy: [{ currency: 'asc' }, { billingInterval: 'asc' }, { version: 'desc' }] } } } } });
    return product?.plans ?? [];
  }

  async findOne(key: string) {
    const plan = await this.prisma.subscriptionPlan.findUnique({ where: { key }, include: { prices: { orderBy: { version: 'desc' } } } });
    if (!plan) throw new NotFoundException('Plan not found');
    return plan;
  }

  async validatePlanChange(orgId: string, _fromPlan: string, toPlanKey: string) {
    const [organization, target] = await Promise.all([
      this.prisma.organization.findFirst({ where: { id: orgId, deletedAt: null }, include: { tenantSubscription: { include: { plan: true } } } }),
      this.prisma.subscriptionPlan.findUnique({ where: { key: toPlanKey, isActive: true }, include: { prices: { where: { isActive: true, amountMinor: { gt: 0 }, currency: 'INR', billingInterval: { in: ['MONTHLY', 'YEARLY'] } } } } }),
    ]);
    if (!organization) throw new NotFoundException('Organization not found');
    if (!target || !target.prices.length) throw new NotFoundException('Active plan with a configured price not found');
    const current = organization.tenantSubscription?.plan;
    if (current && target.id !== current.id && target.tierRank <= current.tierRank) return { valid: false, message: 'The selected plan is not a higher tier', currentPlan: current.name, targetPlan: target.name };
    return { valid: true, message: 'Plan is available for assignment', currentPlan: current?.name ?? null, targetPlan: target.name };
  }
}
