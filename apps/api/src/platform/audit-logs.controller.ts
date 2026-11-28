import {
  Controller,
  Get,
  Query,
  UseGuards,
  Param,
} from '@nestjs/common';
import { Roles } from '../auth/roles.decorator';
import { AuditLogsService } from './audit-logs.service';
import { RolesGuard } from '../auth/roles.guard';

@Controller('audit-logs')
@UseGuards(RolesGuard)
@Roles('platform_admin')
export class AuditLogsController {
  constructor(private readonly auditLogsService: AuditLogsService) {}

  @Get()
  async list(@Query() params: { organizationId?: string; page?: number; limit?: number }) {
    return this.auditLogsService.findAll(params);
  }

  @Get('action/:action')
  async byAction(@Param('action') action: string) {
    return this.auditLogsService.findByAction(action);
  }
}