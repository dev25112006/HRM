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
    if (!organizationId) {
      throw new ForbiddenException('Organization context required');
    }

    const registeredUsers = await this.planEntitlementService.countBillableUsers(this.prisma, organizationId);
    await this.planEntitlementService.enforceRegisteredUserLimit(this.prisma, organizationId, registeredUsers + 1);

    return true;
  }
}
