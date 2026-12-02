import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Query,
  Req,
  Res,
  StreamableFile,
} from '@nestjs/common';
import type { Response } from 'express';
import { AuthenticatedRequest } from '../auth/auth.types';
import { JwtPayload } from '../auth/crypto';
import { Permissions } from '../auth/decorators/permissions.decorator';
import { RecruitmentService } from './recruitment.service';
import {
  ApplicationQueryDto,
  CandidateQueryDto,
  CreateApplicationDto,
  CreateCandidateDto,
  CreateInterviewFeedbackDto,
  CreateJobOfferDto,
  CreateJobOpeningDto,
  InterviewQueryDto,
  JobQueryDto,
  LinkOfferEmployeeDto,
  ScheduleInterviewDto,
  UpdateCandidateDto,
  UpdateInterviewDto,
  UpdateJobOpeningDto,
  UpdateOfferDto,
  UpdateStageDto,
} from './dtos';

@Controller('recruitment')
export class RecruitmentController {
  constructor(private readonly service: RecruitmentService) {}

  @Get('dashboard')
  @Permissions('recruitment.view.dashboard')
  dashboard(@Req() req: AuthenticatedRequest) {
    return this.service.dashboard(req.user as JwtPayload);
  }

  @Get('public-analytics')
  @Permissions('recruitment.view.dashboard')
  publicAnalytics(@Req() req: AuthenticatedRequest) { return this.service.publicAnalytics(req.user as JwtPayload); }

  @Get('applications/:id/resume')
  @Permissions('recruitment.view.applications')
  async applicationResume(@Req() req: AuthenticatedRequest, @Param('id', ParseUUIDPipe) id: string, @Res({ passthrough: true }) res: Response) {
    const result = await this.service.applicationResume(req.user as JwtPayload, id);
    res.set({ 'Content-Type': result.mimeType, 'Content-Disposition': `attachment; filename*=UTF-8''${encodeURIComponent(result.filename)}`, 'Cache-Control': 'private, no-store', 'X-Content-Type-Options': 'nosniff' });
    return new StreamableFile(result.data);
  }

  @Post('job-openings/:id/publish')
  @Permissions('recruitment.manage.job-openings')
  publishJobOpening(@Req() req: AuthenticatedRequest, @Param('id', ParseUUIDPipe) id: string) { return this.service.publishJobOpening(req.user as JwtPayload, id); }

  @Post('job-openings/:id/unpublish')
  @Permissions('recruitment.manage.job-openings')
  unpublishJobOpening(@Req() req: AuthenticatedRequest, @Param('id', ParseUUIDPipe) id: string) { return this.service.unpublishJobOpening(req.user as JwtPayload, id); }

  @Post('job-openings/:id/close')
  @Permissions('recruitment.manage.job-openings')
  closeJobOpening(@Req() req: AuthenticatedRequest, @Param('id', ParseUUIDPipe) id: string) { return this.service.closeJobOpening(req.user as JwtPayload, id); }

  @Post('job-openings')
  @Permissions('recruitment.manage.job-openings')
  createJobOpening(@Req() req: AuthenticatedRequest, @Body() dto: CreateJobOpeningDto) {
    return this.service.createJobOpening(req.user as JwtPayload, dto);
  }

  @Get('job-openings')
  @Permissions('recruitment.view.job-openings')
  findJobOpenings(@Req() req: AuthenticatedRequest, @Query() query: JobQueryDto) {
    return this.service.findJobOpenings(req.user as JwtPayload, query);
  }

  @Get('job-openings/:id')
  @Permissions('recruitment.view.job-openings')
  findJobOpening(@Req() req: AuthenticatedRequest, @Param('id', ParseUUIDPipe) id: string) {
    return this.service.findJobOpening(req.user as JwtPayload, id);
  }

  @Patch('job-openings/:id')
  @Permissions('recruitment.manage.job-openings')
  updateJobOpening(
    @Req() req: AuthenticatedRequest,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateJobOpeningDto,
  ) {
    return this.service.updateJobOpening(req.user as JwtPayload, id, dto);
  }

  @Delete('job-openings/:id')
  @Permissions('recruitment.manage.job-openings')
  deleteJobOpening(@Req() req: AuthenticatedRequest, @Param('id', ParseUUIDPipe) id: string) {
    return this.service.deleteJobOpening(req.user as JwtPayload, id);
  }

  @Post('candidates')
  @Permissions('recruitment.manage.candidates')
  createCandidate(@Req() req: AuthenticatedRequest, @Body() dto: CreateCandidateDto) {
    return this.service.createCandidate(req.user as JwtPayload, dto);
  }

  @Get('candidates')
  @Permissions('recruitment.view.candidates')
  findCandidates(@Req() req: AuthenticatedRequest, @Query() query: CandidateQueryDto) {
    return this.service.findCandidates(req.user as JwtPayload, query);
  }

  @Get('candidates/:id')
  @Permissions('recruitment.view.candidates')
  findCandidate(@Req() req: AuthenticatedRequest, @Param('id', ParseUUIDPipe) id: string) {
    return this.service.findCandidate(req.user as JwtPayload, id);
  }

  @Patch('candidates/:id')
  @Permissions('recruitment.manage.candidates')
  updateCandidate(
    @Req() req: AuthenticatedRequest,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateCandidateDto,
  ) {
    return this.service.updateCandidate(req.user as JwtPayload, id, dto);
  }

  @Delete('candidates/:id')
  @Permissions('recruitment.manage.candidates')
  deleteCandidate(@Req() req: AuthenticatedRequest, @Param('id', ParseUUIDPipe) id: string) {
    return this.service.deleteCandidate(req.user as JwtPayload, id);
  }

  @Post('applications')
  @Permissions('recruitment.manage.applications')
  createApplication(@Req() req: AuthenticatedRequest, @Body() dto: CreateApplicationDto) {
    return this.service.createApplication(req.user as JwtPayload, dto);
  }

  @Get('applications')
  @Permissions('recruitment.view.applications')
  findApplications(@Req() req: AuthenticatedRequest, @Query() query: ApplicationQueryDto) {
    return this.service.findApplications(req.user as JwtPayload, query.jobOpeningId, query.stage);
  }

  @Patch('applications/:id/stage')
  @Permissions('recruitment.manage.applications')
  updateApplicationStage(
    @Req() req: AuthenticatedRequest,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateStageDto,
  ) {
    return this.service.updateApplicationStage(req.user as JwtPayload, id, dto);
  }

  @Post('interviews')
  @Permissions('recruitment.manage.interviews')
  scheduleInterview(@Req() req: AuthenticatedRequest, @Body() dto: ScheduleInterviewDto) {
    return this.service.scheduleInterview(req.user as JwtPayload, dto);
  }

  @Get('interviews')
  @Permissions('recruitment.view.interviews')
  findInterviews(@Req() req: AuthenticatedRequest, @Query() query: InterviewQueryDto) {
    return this.service.findInterviews(req.user as JwtPayload, query);
  }

  @Patch('interviews/:id')
  @Permissions('recruitment.manage.interviews')
  updateInterview(
    @Req() req: AuthenticatedRequest,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateInterviewDto,
  ) {
    return this.service.updateInterview(req.user as JwtPayload, id, dto);
  }

  @Post('interviews/:id/feedback')
  addInterviewFeedback(
    @Req() req: AuthenticatedRequest,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: CreateInterviewFeedbackDto,
  ) {
    return this.service.addInterviewFeedback(req.user as JwtPayload, id, dto);
  }

  @Post('offers')
  @Permissions('recruitment.manage.offers')
  createJobOffer(@Req() req: AuthenticatedRequest, @Body() dto: CreateJobOfferDto) {
    return this.service.createJobOffer(req.user as JwtPayload, dto);
  }

  @Get('offers')
  @Permissions('recruitment.view.offers')
  findJobOffers(@Req() req: AuthenticatedRequest) {
    return this.service.findJobOffers(req.user as JwtPayload);
  }

  @Get('offers/:id/eligible-employees')
  @Permissions('recruitment.manage.offers')
  findOfferEmployeeMatches(
    @Req() req: AuthenticatedRequest,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    return this.service.findOfferEmployeeMatches(req.user as JwtPayload, id);
  }

  @Patch('offers/:id/status')
  @Permissions('recruitment.manage.offers')
  updateJobOffer(
    @Req() req: AuthenticatedRequest,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateOfferDto,
  ) {
    return this.service.updateJobOffer(req.user as JwtPayload, id, dto);
  }

  @Post('offers/:id/link-employee')
  @Permissions('recruitment.manage.offers')
  linkOfferEmployee(
    @Req() req: AuthenticatedRequest,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: LinkOfferEmployeeDto,
  ) {
    return this.service.linkOfferEmployee(req.user as JwtPayload, id, dto);
  }
}
