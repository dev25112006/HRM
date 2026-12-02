import { ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { createHash } from 'node:crypto';
import { isDeepStrictEqual } from 'node:util';
import { CommerceOrderStatus, Prisma, ProvisioningStatus } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';

@Injectable()
export class ProvisioningService {
  constructor(private readonly prisma: PrismaService) {}

  /** Internal CLI-only path for non-billing trials in a verified staging environment. */
  async createStagingDemoTrial(tx: Prisma.TransactionClient, organizationId: string, planKey: 'professional' | 'enterprise', expectedSeatLimit: 15 | 60) {
    if (process.env.NODE_ENV !== 'production' || process.env.DEPLOYMENT_ENV !== 'staging') {
      throw new ConflictException('STAGING_DEMO_TRIALS_REQUIRE_STAGING');
    }
    const expected = planKey === 'professional' ? 15 : 60;
    if (expectedSeatLimit !== expected) throw new ConflictException('STAGING_DEMO_PLAN_LIMIT_MISMATCH');
    const plan = await tx.subscriptionPlan.findFirst({
      where: { key: planKey, isActive: true, product: { slug: 'hrm', isActive: true } },
      include: { prices: { where: { isActive: true, billingInterval: 'MONTHLY', currency: 'INR', amountMinor: { gt: 0 } }, orderBy: { version: 'desc' }, take: 1 } },
    });
    if (!plan) throw new NotFoundException('ACTIVE_STAGING_DEMO_PLAN_NOT_FOUND');
    const entitlements = plan.entitlements && typeof plan.entitlements === 'object' && !Array.isArray(plan.entitlements)
      ? plan.entitlements as Record<string, unknown>
      : {};
    if (entitlements.maxUsers !== expectedSeatLimit) throw new ConflictException('STAGING_DEMO_PLAN_ENTITLEMENT_MISMATCH');
    const price = plan.prices[0];
    if (!price) throw new ConflictException('ACTIVE_MONTHLY_CATALOG_PRICE_REQUIRED');

    const existing = await tx.tenantSubscription.findUnique({ where: { organizationId } });
    if (existing) {
      if (existing.planId !== plan.id || existing.priceId !== price.id || existing.status !== 'TRIAL' || !isDeepStrictEqual(existing.entitlements, plan.entitlements)) {
        throw new ConflictException('EXISTING_DEMO_SUBSCRIPTION_CONFLICT');
      }
      return existing;
    }
    const startsAt = new Date();
    return tx.tenantSubscription.create({ data: {
      organizationId,
      planId: plan.id,
      priceId: price.id,
      status: 'TRIAL',
      startsAt,
      trialEndsAt: new Date(startsAt.getTime() + 30 * 24 * 60 * 60 * 1000),
      entitlements: plan.entitlements ?? Prisma.JsonNull,
    } });
  }

  async provision(dto: { orderId: string; organizationName: string; organizationSlug?: string; ownerEmail: string; ownerName: string; planKey: string; entitlements?: Record<string, unknown> }, idempotencyKey: string) {
    const paidOrder = await this.prisma.commerceOrder.findUnique({ where: { id: dto.orderId }, include: { plan: true } });
    if (!paidOrder || (paidOrder.status !== CommerceOrderStatus.PAID && paidOrder.status !== CommerceOrderStatus.PROVISIONING && paidOrder.status !== CommerceOrderStatus.COMPLETED)) {
      throw new ConflictException('PAYMENT_NOT_CONFIRMED');
    }
    if (paidOrder.organizationName !== dto.organizationName || paidOrder.ownerEmail !== dto.ownerEmail.trim().toLowerCase() || paidOrder.plan.key !== dto.planKey) {
      throw new ConflictException('PROVISIONING_ORDER_MISMATCH');
    }
    const requestHash = createHash('sha256').update(JSON.stringify({ ...dto, ownerEmail: dto.ownerEmail.toLowerCase() })).digest('hex');
    const existing = await this.prisma.provisioningRequest.findUnique({ where: { idempotencyKey }, include: { organization: true } });
    if (existing) {
      if (existing.orderId !== dto.orderId || existing.requestHash !== requestHash) throw new ConflictException('IDEMPOTENCY_KEY_REUSED');
      return { requestId: existing.id, status: existing.status, organization: existing.organization };
    }

    const plan = await this.prisma.subscriptionPlan.findUnique({ where: { key: dto.planKey } });
    if (!plan?.isActive) throw new NotFoundException('PLAN_NOT_FOUND');
    const ownerEmail = dto.ownerEmail.trim().toLowerCase();
    const baseSlug = (dto.organizationSlug || dto.organizationName).toLowerCase().trim().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 60) || 'organization';

    try {
      const created = await this.prisma.$transaction(async (tx) => {
        const currentOrder = await tx.commerceOrder.findUnique({ where: { id: dto.orderId } });
        if (!currentOrder || (currentOrder.status !== CommerceOrderStatus.PAID && currentOrder.status !== CommerceOrderStatus.PROVISIONING)) {
          throw new ConflictException('PAYMENT_NOT_CONFIRMED');
        }
        const request = await tx.provisioningRequest.create({ data: { idempotencyKey, orderId: dto.orderId, requestHash } });
        let slug = baseSlug;
        let suffix = 1;
        while (await tx.organization.findUnique({ where: { slug } })) slug = `${baseSlug}-${suffix++}`;
        const organization = await tx.organization.create({ data: { name: dto.organizationName.trim(), email: ownerEmail, slug, status: 'PENDING_PROVISIONING' } });
        const role = await tx.role.create({ data: { name: 'Organization Owner', key: 'org_admin', scope: 'ORGANIZATION', organizationId: organization.id, isSystem: true } });
        const permissions = await tx.permission.findMany({ where: { key: { not: { startsWith: 'platform.' } } } });
        await tx.rolePermission.createMany({ data: permissions.map((permission) => ({ roleId: role.id, permissionId: permission.id })), skipDuplicates: true });
        await tx.tenantSubscription.create({ data: { organizationId: organization.id, planId: plan.id, status: 'ACTIVE', startsAt: new Date(), entitlements: plan.entitlements ?? Prisma.JsonNull } });
        await tx.auditLog.create({ data: { organizationId: organization.id, action: 'tenant.payment_verified.pending_account_provisioning', entityType: 'Organization', entityId: organization.id, newValues: { orderId: dto.orderId, planKey: plan.key } as Prisma.InputJsonValue } });
        await tx.provisioningRequest.update({ where: { id: request.id }, data: { status: ProvisioningStatus.AWAITING_ACCOUNT_PROVISIONING, organizationId: organization.id } });
        return { requestId: request.id, status: ProvisioningStatus.AWAITING_ACCOUNT_PROVISIONING, organization: { id: organization.id, name: organization.name, slug: organization.slug } };
      }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable });
      return created;
    } catch (error) {
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
        const duplicate = await this.prisma.provisioningRequest.findUnique({ where: { idempotencyKey }, include: { organization: true } });
        if (duplicate?.orderId === dto.orderId && duplicate.requestHash === requestHash) return { requestId: duplicate.id, status: duplicate.status, organization: duplicate.organization };
        throw new ConflictException('IDEMPOTENCY_KEY_REUSED');
      }
      throw error;
    }
  }

  async getStatus(requestId: string) {
    const request = await this.prisma.provisioningRequest.findUnique({ where: { id: requestId }, include: { organization: true } });
    if (!request) throw new NotFoundException('PROVISIONING_NOT_FOUND');
    return { requestId: request.id, orderId: request.orderId, status: request.status, organization: request.organization };
  }
}





