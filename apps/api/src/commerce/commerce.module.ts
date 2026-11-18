import { Module } from '@nestjs/common';
import { ProvisioningModule } from '../provisioning/provisioning.module';
import { CommerceController } from './commerce.controller';
import { CommerceService } from './commerce.service';

@Module({ imports: [ProvisioningModule], controllers: [CommerceController], providers: [CommerceService], exports: [CommerceService] })
export class CommerceModule {}
