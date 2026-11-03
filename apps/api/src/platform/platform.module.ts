import { Module } from '@nestjs/common';
import { PlatformController, PublicController } from './platform.controller';
import { PlatformService } from './platform.service';
import { PlatformGuard } from './platform.guard';

@Module({
  controllers: [PlatformController, PublicController],
  providers: [PlatformService, PlatformGuard],
})
export class PlatformModule {}
