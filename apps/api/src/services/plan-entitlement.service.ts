
import {
  Injectable,
  BadRequestException,
} from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { Prisma } from '@prisma/client';
import { getConfiguredUserLimit } from '../platform/subscription-billing';

export type PlanEntitlement = {
  key: string;
  name: string;
  description?: string;
  isActive: boolean;
  employeeLimit: number | null;
  storageLimit?: number | null;
  modules: string[];
};

@Injectable()
export class PlanEntitlementService {
  constructor(private readonly prisma: PrismaService) {}

  async countBillableUsers(client: PrismaService | Prisma.TransactionClient, organizationId: string): Promise<number> {
    // Membership has a unique (userId, organizationId) constraint. Count each
    // non-deleted tenant account once and exclude platform Super Admin users.
    return client.organizationMembership.count({
      where: { organizationId, user: { deletedAt: null, platformRoleId: null } },
    });
  }

  async enforceRegisteredUserLimit(client: PrismaService | Prisma.TransactionClient, organizationId: string, projectedTotal: number): Promise<void> {
    const subscription = await client.tenantSubscription.findUnique({ where: { organizationId }, include: { plan: true } });
    if (!subscription) throw new BadRequestException('An active Professional or Enterprise subscription is required before adding workspace users');
    const now = new Date();
    const expiresAt = subscription.status === 'TRIAL' ? subscription.trialEndsAt : subscription.endsAt;
    if ((subscription.status !== 'ACTIVE' && subscription.status !== 'TRIAL') || (expiresAt && expiresAt <= now)) {
      throw new BadRequestException('The organization subscription is not active');
    }
    if (!subscription.plan.isActive) throw new BadRequestException('The assigned subscription plan is unavailable');
    const limit = getConfiguredUserLimit(subscription.entitlements ?? subscription.plan.entitlements);
    if (limit !== null && projectedTotal > limit) {
      throw new BadRequestException(`Registered user limit reached (${projectedTotal - 1}/${limit}). Remove or deactivate a workspace membership, or select a plan with a higher seat limit.`);
    }
  }

  async getPlanEntitlement(
    planKey: string,
  ): Promise<PlanEntitlement | null> {
    const plan = await this.prisma.subscriptionPlan.findUnique({
      where: { key: planKey },
    });

    if (!plan) return null;

    const stored = plan.entitlements && typeof plan.entitlements === 'object' && !Array.isArray(plan.entitlements)
      ? plan.entitlements as Record<string, unknown>
      : {};
    const configuredLimit = stored.maxUsers ?? stored.maxEmployees ?? stored.employeeLimit;
    const configuredModules = stored.modules;
    const entitlement: PlanEntitlement = {
      key: plan.key,
      name: plan.name,
      description: plan.description ?? undefined,
      isActive: plan.isActive,
      employeeLimit: typeof configuredLimit === 'number' && Number.isSafeInteger(configuredLimit) && configuredLimit >= 0 ? configuredLimit : null,
      storageLimit: typeof stored.maxStorageMb === 'number' ? stored.maxStorageMb : undefined,
      modules: Array.isArray(configuredModules) && configuredModules.every((value) => typeof value === 'string') ? configuredModules : [],
    };

    return entitlement;
  }

  async checkPlanLimit(
    organizationId: string,
    employeeCount: number,
    planKey: string,
  ): Promise<{
    withinLimit: boolean;
    limit: number | null;
    currentCount: number;
  }> {
    if (!organizationId || employeeCount < 0) {
      throw new BadRequestException('Invalid organization or employee count');
    }

    const entitlement = await this.getPlanEntitlement(planKey);

    const currentCount = await this.countBillableUsers(this.prisma, organizationId);

    if (!entitlement || !entitlement.isActive) {
      return {
        withinLimit: false,
        limit: null,
        currentCount,
      };
    }

    // employeeCount represents the projected total employee count.
    const limit = entitlement.employeeLimit;

    return {
      withinLimit: limit === null || employeeCount <= limit,
      limit,
      currentCount,
    };
  }

  async enforceEmployeeLimit(
    client: PrismaService | Prisma.TransactionClient,
    organizationId: string,
    projectedTotal: number,
  ): Promise<void> {
    const subscription = await client.tenantSubscription.findUnique({
      where: { organizationId },
      include: { plan: true },
    });
    // Existing organizations without subscriptions retain their legacy access.
    if (!subscription) return;
    const now = new Date();
    const expiresAt = subscription.status === 'TRIAL' ? subscription.trialEndsAt : subscription.endsAt;
    if ((subscription.status !== 'ACTIVE' && subscription.status !== 'TRIAL') || (expiresAt && expiresAt <= now)) {
      throw new BadRequestException('The organization subscription is not active');
    }
    const snapshot = subscription.entitlements ?? subscription.plan.entitlements;
    const values = snapshot && typeof snapshot === 'object' && !Array.isArray(snapshot)
      ? snapshot as Record<string, unknown>
      : {};
    if (!subscription.plan.isActive) throw new BadRequestException('The assigned subscription plan is unavailable');
    const limit = values.maxUsers ?? values.maxEmployees ?? values.employeeLimit;
    const employeeLimit = typeof limit === 'number' && Number.isSafeInteger(limit) && limit >= 0 ? limit : null;
    if (employeeLimit !== null && projectedTotal > employeeLimit) {
      throw new BadRequestException('Employee limit exceeded for the assigned plan');
    }
  }

  async checkOrganizationPlan(
    organizationId: string,
  ): Promise<{
    planKey: string | null;
    status: string;
    entitlement: PlanEntitlement | null;
  }> {
    const subscription = await this.prisma.tenantSubscription.findUnique({
      where: { organizationId },
      include: { plan: true },
    });

    if (!subscription) {
      return {
        planKey: null,
        status: 'NO_SUBSCRIPTION',
        entitlement: null,
      };
    }

    const configured = subscription.entitlements ?? subscription.plan.entitlements;
    const entitlement = await this.getPlanEntitlement(subscription.plan.key);
    if (entitlement && configured && typeof configured === 'object' && !Array.isArray(configured)) {
      const values = configured as Record<string, unknown>;
      const employeeLimit = values.maxUsers ?? values.maxEmployees ?? values.employeeLimit;
      if (typeof employeeLimit === 'number' && Number.isSafeInteger(employeeLimit) && employeeLimit >= 0) entitlement.employeeLimit = employeeLimit;
      if (typeof values.maxStorageMb === 'number') entitlement.storageLimit = values.maxStorageMb;
      if (Array.isArray(values.modules) && values.modules.every((value) => typeof value === 'string')) entitlement.modules = values.modules;
    }

    const expiresAt = subscription.status === 'TRIAL'
      ? subscription.trialEndsAt
      : subscription.endsAt;
    const expired = expiresAt !== null && expiresAt !== undefined && expiresAt <= new Date();
    const accessAllowed = !expired && (subscription.status === 'ACTIVE' || subscription.status === 'TRIAL');

    return {
      planKey: subscription.plan.key,
      status: expired ? 'EXPIRED' : subscription.status,
      entitlement: entitlement ? { ...entitlement, isActive: entitlement.isActive && accessAllowed } : null,
    };
  }
}
