import { Module } from '@nestjs/common';
import { ProvisioningController } from './provisioning.controller';
import { ProvisioningService } from './provisioning.service';
import { ProvisioningServiceGuard } from './provisioning.guard';

@Module({ controllers: [ProvisioningController], providers: [ProvisioningService, ProvisioningServiceGuard], exports: [ProvisioningService] })
export class ProvisioningModule {}
