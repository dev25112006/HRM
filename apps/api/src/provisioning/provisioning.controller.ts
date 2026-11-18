import { BadRequestException, Body, Controller, Get, Headers, Param, Post, UseGuards } from '@nestjs/common';
import { Public } from '../auth/decorators/public.decorator';
import { ProvisioningService } from './provisioning.service';
import { ProvisioningServiceGuard } from './provisioning.guard';
import { ProvisionTenantDto } from './provision-tenant.dto';

@Public()
@UseGuards(ProvisioningServiceGuard)
@Controller('internal/v1')
export class ProvisioningController {
  constructor(private readonly service: ProvisioningService) {}

  @Post('tenants/provision')
  provision(@Body() dto: ProvisionTenantDto, @Headers('idempotency-key') key?: string) {
    if (!key || key.length < 8 || key.length > 120) throw new BadRequestException('A valid Idempotency-Key header is required');
    return this.service.provision(dto, key);
  }

  @Get('provisioning/:requestId')
  status(@Param('requestId') requestId: string) {
    return this.service.getStatus(requestId);
  }
}

