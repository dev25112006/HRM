
import { Module } from '@nestjs/common';
import { SubscriptionsController } from './subscriptions.controller';
import { SubscriptionsService } from './subscriptions.service';
import { PlanEntitlementsModule } from '../services/plan-entitlements.module';
import { CommerceModule } from '../commerce/commerce.module';

@Module({
  imports: [PlanEntitlementsModule, CommerceModule],
  controllers: [SubscriptionsController],
  providers: [
    SubscriptionsService,
  ],
  exports: [
    SubscriptionsService,
    PlanEntitlementsModule,
  ],
})
export class SubscriptionsModule {}
