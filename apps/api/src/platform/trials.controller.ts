import {
  Controller,
  Post,
  Body,
  Param,
  UseGuards,
} from '@nestjs/common';
import { Roles } from '../auth/roles.decorator';
import { TrialsService } from './trials.service';
import { RolesGuard } from '../auth/roles.guard';

@Controller('trials')
@UseGuards(RolesGuard)
@Roles('platform_admin')
export class TrialsController {
  constructor(private readonly trialsService: TrialsService) {}

  @Post()
  start() {
    return this.trialsService.startTrialRegistration();
  }

  @Post(':orgId/extend')
  extend(
    @Param('orgId') orgId: string,
    @Body() body: { days: number; reason: string },
  ) {
    return this.trialsService.extend(orgId, body.days, body.reason);
  }

  @Post(':orgId/convert')
  convert(
    @Param('orgId') orgId: string,
    @Body() body: { planKey: string },
  ) {
    return this.trialsService.convert(orgId, body.planKey);
  }
}