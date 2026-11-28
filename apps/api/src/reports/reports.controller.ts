import { Controller, Get, Query, Req, Res, UseGuards } from '@nestjs/common';
import type { Response } from 'express';
import { AuthenticatedRequest } from '../auth/auth.types';
import { JwtPayload } from '../auth/crypto';
import { PlatformGuard } from '../platform/platform.guard';
import { PlatformPermissions } from '../platform/platform.decorator';
import { ReportQueryDto } from './reports.dto';
import { ReportsService } from './reports.service';

@Controller('reports')
export class ReportsController {
  constructor(private readonly reports: ReportsService) {}

  @Get('overview') overview(@Req() req: AuthenticatedRequest, @Query() query: ReportQueryDto) { return this.reports.overview(req.user as JwtPayload, query); }
  @Get('personal') personal(@Req() req: AuthenticatedRequest, @Query() query: ReportQueryDto) { return this.reports.personal(req.user as JwtPayload, query); }
  @Get('workforce') workforce(@Req() req: AuthenticatedRequest, @Query() query: ReportQueryDto) { return this.reports.workforce(req.user as JwtPayload, query); }
  @Get('attendance') attendance(@Req() req: AuthenticatedRequest, @Query() query: ReportQueryDto) { return this.reports.attendance(req.user as JwtPayload, query); }
  @Get('leave') leave(@Req() req: AuthenticatedRequest, @Query() query: ReportQueryDto) { return this.reports.leave(req.user as JwtPayload, query); }
  @Get('payroll') payroll(@Req() req: AuthenticatedRequest, @Query() query: ReportQueryDto) { return this.reports.payroll(req.user as JwtPayload, query); }
  @Get('recruitment') recruitment(@Req() req: AuthenticatedRequest, @Query() query: ReportQueryDto) { return this.reports.recruitment(req.user as JwtPayload, query); }
  @Get('documents') documents(@Req() req: AuthenticatedRequest, @Query() query: ReportQueryDto) { return this.reports.documents(req.user as JwtPayload, query); }
  @Get('vendors') vendors(@Req() req: AuthenticatedRequest, @Query() query: ReportQueryDto) { return this.reports.vendors(req.user as JwtPayload, query); }

  @Get('platform') @UseGuards(PlatformGuard) @PlatformPermissions('platform.tenants.view')
  platform(@Req() req: AuthenticatedRequest, @Query() query: ReportQueryDto) { return this.reports.platform(req.user as JwtPayload, query); }

  @Get('export') async exportCsv(@Req() req: AuthenticatedRequest, @Query() query: ReportQueryDto & { section?: string }, @Res({ passthrough: true }) res: Response) {
    const result = await this.reports.exportCsv(req.user as JwtPayload, query.section ?? 'overview', query);
    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', `attachment; filename="${result.filename}"`);
    return result.csv;
  }
}
