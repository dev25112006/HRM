import {
  Controller,
  Post,
  Body,
  Param,
  Get,
  UseGuards,
} from '@nestjs/common';
import { Roles } from '../auth/roles.decorator';
import { DemoRequestsService } from './demo-requests.service';
import { RolesGuard } from '../auth/roles.guard';

@Controller('demo-requests')
@UseGuards(RolesGuard)
@Roles('platform_admin')
export class DemoRequestsController {
  constructor(private readonly demoRequestsService: DemoRequestsService) {}

  @Post()
  create(@Body() body: {
    name: string;
    email: string;
    phone: string;
    companyName: string;
    employeeCountRange: string;
    industry: string;
    interestedPlan: string;
    message?: string;
  }) {
    return this.demoRequestsService.create(body);
  }

  @Post(':id/status')
  updateStatus(
    @Param('id') demoId: string,
    @Body() body: { status: 'CONTACTED' | 'DEMO_SCHEDULED' | 'DEMO_COMPLETED' | 'CONVERTED' | 'CLOSED' },
  ) {
    return this.demoRequestsService.updateStatus(demoId, body.status);
  }

  @Post(':id/convert')
  convert(
    @Param('demoId') demoId: string,
    @Body() body: { planKey: string; reason?: string },
  ) {
    return this.demoRequestsService.convert(demoId, body.planKey);
  }

  @Get()
  list() {
    return this.demoRequestsService.list();
  }
}