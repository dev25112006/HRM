import { Controller, Get, Param, Post, Query, Req, UploadedFile, UseInterceptors, Body, BadRequestException } from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { Public } from '../auth/decorators/public.decorator';
import { UploadedFile as UploadedFileData } from '../common/uploaded-file';
import { PublicJobApplicationDto, PublicJobEventDto, PublicJobQueryDto } from './public-recruitment.dto';
import { PublicRecruitmentService } from './public-recruitment.service';

@Controller('public/jobs')
@Public()
export class PublicRecruitmentController {
  constructor(private readonly service: PublicRecruitmentService) {}
  @Get() list(@Query() query: PublicJobQueryDto, @Req() req: { ip?: string }) { return this.service.list(query, req.ip ?? 'unknown'); }
  @Get('sitemap') sitemap(@Req() req: { ip?: string }) { return this.service.sitemap(req.ip ?? 'unknown'); }
  @Get(':organizationSlug/:jobSlug/metadata') metadata(@Param('organizationSlug') org: string, @Param('jobSlug') job: string) { return this.service.metadata(org, job); }
  @Get(':organizationSlug/:jobSlug') detail(@Param('organizationSlug') org: string, @Param('jobSlug') job: string, @Req() req: { ip?: string; query?: Record<string, string>; headers?: { cookie?: string } }) { const staffCookie = /(?:^|;\s*)access_token=/.test(req.headers?.cookie ?? ''); return this.service.detail(org, job, req.ip ?? 'unknown', { utmSource: req.query?.utm_source, utmMedium: req.query?.utm_medium, utmCampaign: req.query?.utm_campaign }, staffCookie); }
  @Post(':organizationSlug/:jobSlug/events') event(@Param('organizationSlug') org: string, @Param('jobSlug') job: string, @Body() dto: PublicJobEventDto, @Req() req: { ip?: string }) { return this.service.event(org, job, dto, req.ip ?? 'unknown'); }
  @Post(':organizationSlug/:jobSlug/applications')
  @UseInterceptors(FileInterceptor('resume', { limits: { fileSize: 5 * 1024 * 1024, files: 1 } }))
  apply(@Param('organizationSlug') org: string, @Param('jobSlug') job: string, @Body() dto: PublicJobApplicationDto, @UploadedFile() resume: UploadedFileData | undefined, @Req() req: { ip?: string }) {
    if (resume && resume.size > 5 * 1024 * 1024) throw new BadRequestException('Resume must be 5 MB or smaller');
    return this.service.apply(org, job, dto, resume, req.ip ?? 'unknown');
  }
}
