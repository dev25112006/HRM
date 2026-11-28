import { Module } from '@nestjs/common';
import { PlanEntitlementService } from './plan-entitlement.service';

@Module({ providers: [PlanEntitlementService], exports: [PlanEntitlementService] })
export class PlanEntitlementsModule {}
