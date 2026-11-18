import { CanActivate, ExecutionContext, ForbiddenException, Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { PlanEntitlementService } from '../services/plan-entitlement.service';

@Injectable()
export class PlanLimitGuard implements CanActivate {
  constructor(
    private readonly prisma: PrismaService,
    private readonly planEntitlementService: PlanEntitlementService,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest();
    const organizationId = request?.organization?.id;
    const employeeCount = request?.body?.employeeCount ?? request?.query?.employeeCount
      ? Number(request.body?.employeeCount ?? request.query?.employeeCount)
      : undefined;

    if (!organizationId) {
      throw new ForbiddenException('Organization context required');
    }

    // Get the plan key from the organization's subscription
    const rows = (await this.prisma.$queryRaw`
      SELECT p."key" AS "planKey", s."status" AS "status"
      FROM "TenantSubscription" s
      JOIN "SubscriptionPlan" p ON p."id" = s."planId"
      WHERE s."organizationId" = ${organizationId}
    `) as Array<{ planKey: string; status: string }>;
    const subscription = rows[0];
    const planKey = subscription?.planKey;
    const status = subscription?.status;

    if (!planKey) {
      // No subscription, allow creation (will be trialing)
      return true;
    }

    // Check if the plan limit is exceeded
    const { withinLimit, limit } = await this.planEntitlementService.checkPlanLimit(
      organizationId,
      employeeCount ?? 0,
      planKey,
    );

    if (!withinLimit) {
      throw new ForbiddenException(
        `Employee limit exceeded for ${planKey} plan. Maximum: ${limit === null ? 'unlimited' : limit}`,
      );
    }

    return true;
  }
}
