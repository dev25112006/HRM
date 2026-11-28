import {
  Controller,
  Get,
  Query,
  Post,
  Param,
  Body,
  UseGuards,
  ParseUUIDPipe,
  HttpCode,
  HttpStatus,
Req,
} from '@nestjs/common';
import { OrganizationService } from './organization.service';
import { RolesGuard } from '../auth/roles.guard';
import { Roles } from '../auth/roles.decorator';

@Controller('organizations')
@UseGuards(RolesGuard)
@Roles('platform_admin')
export class OrganizationController {
  constructor(private readonly organizationService: OrganizationService) {}

  @Get()
  async list(
    @Query('status') status?: 'ACTIVE' | 'SUSPENDED' | 'CLOSED',
    @Query('search') search?: string,
    @Query('page') page = 1,
    @Query('limit') limit = 20,
  ) {
    return this.organizationService.list({ status, search, page, limit });
  }

  @Get(':id')
  async get(@Param('id', ParseUUIDPipe) id: string) {
    return this.organizationService.findOne(id);
  }

  @Post(':id/suspend')
  @HttpCode(HttpStatus.OK)
  async suspend(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() body: { reason: string },
    @Req() req: any,
  ) {
    const adminId = req.user?.['userId'] || req.user?.id;
    return this.organizationService.suspend(id, body.reason, adminId);
  }

  @Post(':id/reactivate')
  @HttpCode(HttpStatus.OK)
  async reactivate(
    @Param('id', ParseUUIDPipe) id: string,
    @Req() req: any,
  ) {
    const adminId = req.user?.['userId'] || req.user?.id;
    return this.organizationService.reactivate(id, adminId);
  }
}