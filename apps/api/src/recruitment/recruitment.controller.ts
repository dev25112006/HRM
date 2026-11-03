import {
  Controller,
  Get,
  Post,
  Patch,
  Body,
  Param,
  Query,
  ParseUUIDPipe,
  Req,
} from '@nestjs/common';
import { AuthenticatedRequest } from '../auth/auth.types';
import { JwtPayload } from '../auth/crypto';
import { RecruitmentService } from './recruitment.service';
import { CreateJobOpeningDto, UpdateJobOpeningDto, JobQueryDto } from './dtos';
import { Permissions } from '../auth/decorators/permissions.decorator';

@Controller('recruitment')
export class RecruitmentController {
  constructor(private readonly service: RecruitmentService) {}

  // --- Job Openings ---

  @Post('job-openings')
  @Permissions('recruitment.manage.job-openings')
  async createJobOpening(@Req() req: AuthenticatedRequest, @Body() dto: CreateJobOpeningDto) {
    return this.service.createJobOpening(req.user as JwtPayload, dto);
  }

  @Get('job-openings')
  @Permissions('recruitment.view.job-openings')
  async findJobOpenings(@Req() req: AuthenticatedRequest, @Query() query: JobQueryDto) {
    return this.service.findJobOpenings(req.user as JwtPayload, query);
  }

  @Get('job-openings/:id')
  @Permissions('recruitment.view.job-openings')
  async findJobOpening(@Req() req: AuthenticatedRequest, @Param('id', ParseUUIDPipe) id: string) {
    return this.service.findJobOpening(req.user as JwtPayload, id);
  }

  @Patch('job-openings/:id')
  @Permissions('recruitment.manage.job-openings')
  async updateJobOpening(@Req() req: AuthenticatedRequest, @Param('id', ParseUUIDPipe) id: string, @Body() dto: UpdateJobOpeningDto) {
    return this.service.updateJobOpening(req.user as JwtPayload, id, dto);
  }

  // --- Dashboard ---

  @Get('dashboard')
  @Permissions('recruitment.jobs.manage')
  async dashboard(@Req() req: AuthenticatedRequest) {
    return this.service.dashboard(req.user as JwtPayload);
  }
}