import { Module } from '@nestjs/common';
import {
  PlatformController,
  PublicController,
} from './platform.controller';
import { PlatformService } from './platform.service';
import { PlatformGuard } from './platform.guard';
import { SubscriptionsModule } from './subscriptions.module';
import { CommerceModule } from '../commerce/commerce.module';

@Module({
  imports: [SubscriptionsModule, CommerceModule],
  controllers: [PlatformController, PublicController],
  providers: [PlatformService, PlatformGuard],
  exports: [PlatformService],
})
export class PlatformModule {}
