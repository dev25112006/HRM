import {
  Controller,
  Get,
  Post,
  Body,
  Param,
  UseGuards,
} from '@nestjs/common';
import { Roles } from '../auth/roles.decorator';
import { PlansService } from './plans.service';
import { RolesGuard } from '../auth/roles.guard';

@Controller('plans')
@UseGuards(RolesGuard)
@Roles('platform_admin')
export class PlansController {
  constructor(private readonly plansService: PlansService) {}

  @Get()
  async list() {
    return this.plansService.findAll();
  }

  @Get(':key')
  async get(@Param('key') key: string) {
    return this.plansService.findOne(key);
  }

  @Post(':orgId/change')
  async changePlan(
    @Param('orgId') orgId: string,
    @Body() body: { toPlanKey: string },
  ) {
    return this.plansService.validatePlanChange(orgId, '', body.toPlanKey);
  }
}