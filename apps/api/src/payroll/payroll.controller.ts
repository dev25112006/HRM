import {
  Body,
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Query,
  Req,
} from '@nestjs/common';
import { AuthenticatedRequest } from '../auth/auth.types';
import { JwtPayload } from '../auth/crypto';
import { Permissions } from '../auth/decorators/permissions.decorator';
import {
  AddSalaryStructureComponentDto,
  AssignSalaryStructureDto,
  CreatePayrollPeriodDto,
  CreateSalaryComponentDto,
  CreateSalaryStructureDto,
  EndSalaryAssignmentDto,
  PayrollPeriodQueryDto,
  SalaryAssignmentQueryDto,
} from './dtos';
import { PayrollService } from './payroll.service';

@Controller('payroll')
export class PayrollController {
  constructor(private readonly service: PayrollService) {}

  @Get('dashboard')
  @Permissions('payroll.view')
  dashboard(@Req() req: AuthenticatedRequest) {
    return this.service.dashboard(req.user as JwtPayload);
  }

  @Post('salary-structures')
  @Permissions('payroll.manage.salary')
  createSalaryStructure(@Req() req: AuthenticatedRequest, @Body() dto: CreateSalaryStructureDto) {
    return this.service.createSalaryStructure(req.user as JwtPayload, dto);
  }

  @Get('salary-structures')
  @Permissions('payroll.view')
  findSalaryStructures(@Req() req: AuthenticatedRequest) {
    return this.service.findSalaryStructures(req.user as JwtPayload);
  }

  @Post('salary-components')
  @Permissions('payroll.manage.salary')
  createSalaryComponent(@Req() req: AuthenticatedRequest, @Body() dto: CreateSalaryComponentDto) {
    return this.service.createSalaryComponent(req.user as JwtPayload, dto);
  }

  @Get('salary-components')
  @Permissions('payroll.view')
  findSalaryComponents(@Req() req: AuthenticatedRequest) {
    return this.service.findSalaryComponents(req.user as JwtPayload);
  }

  @Post('salary-structures/:id/components')
  @Permissions('payroll.manage.salary')
  addSalaryStructureComponent(
    @Req() req: AuthenticatedRequest,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: AddSalaryStructureComponentDto,
  ) {
    return this.service.addSalaryStructureComponent(req.user as JwtPayload, id, dto);
  }

  @Post('salary-assignments')
  @Permissions('payroll.manage.salary')
  assignSalaryStructure(@Req() req: AuthenticatedRequest, @Body() dto: AssignSalaryStructureDto) {
    return this.service.assignSalaryStructure(req.user as JwtPayload, dto);
  }

  @Patch('salary-assignments/:id/end-date')
  @Permissions('payroll.manage.salary')
  endSalaryAssignment(
    @Req() req: AuthenticatedRequest,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: EndSalaryAssignmentDto,
  ) {
    return this.service.endSalaryAssignment(req.user as JwtPayload, id, dto.effectiveTo);
  }

  @Get('salary-assignments')
  @Permissions('payroll.view')
  findSalaryAssignments(
    @Req() req: AuthenticatedRequest,
    @Query() query: SalaryAssignmentQueryDto,
  ) {
    return this.service.findSalaryAssignments(req.user as JwtPayload, query.employeeProfileId);
  }

  @Post('periods')
  @Permissions('payroll.manage.periods')
  createPayrollPeriod(@Req() req: AuthenticatedRequest, @Body() dto: CreatePayrollPeriodDto) {
    return this.service.createPayrollPeriod(req.user as JwtPayload, dto);
  }

  @Get('periods')
  @Permissions('payroll.view')
  findPayrollPeriods(@Req() req: AuthenticatedRequest, @Query() query: PayrollPeriodQueryDto) {
    return this.service.findPayrollPeriods(req.user as JwtPayload, query);
  }

  @Post('periods/:id/calculate')
  @Permissions('payroll.calculate')
  calculatePayrollPeriod(@Req() req: AuthenticatedRequest, @Param('id', ParseUUIDPipe) id: string) {
    return this.service.calculatePayrollPeriod(req.user as JwtPayload, id);
  }

  @Post('periods/:id/review')
  @Permissions('payroll.review')
  reviewPayrollPeriod(@Req() req: AuthenticatedRequest, @Param('id', ParseUUIDPipe) id: string) {
    return this.service.transitionPayrollPeriod(req.user as JwtPayload, id, 'REVIEWED');
  }

  @Post('periods/:id/approve')
  @Permissions('payroll.approve')
  approvePayrollPeriod(@Req() req: AuthenticatedRequest, @Param('id', ParseUUIDPipe) id: string) {
    return this.service.transitionPayrollPeriod(req.user as JwtPayload, id, 'APPROVED');
  }

  @Post('periods/:id/finalize')
  @Permissions('payroll.finalize')
  finalizePayrollPeriod(@Req() req: AuthenticatedRequest, @Param('id', ParseUUIDPipe) id: string) {
    return this.service.transitionPayrollPeriod(req.user as JwtPayload, id, 'FINALIZED');
  }

  @Get('periods/:id/records')
  @Permissions('payroll.view')
  findPeriodRecords(@Req() req: AuthenticatedRequest, @Param('id', ParseUUIDPipe) id: string) {
    return this.service.findPeriodRecords(req.user as JwtPayload, id);
  }

  @Get('periods/:id/summary')
  @Permissions('payroll.view')
  getPeriodSummary(@Req() req: AuthenticatedRequest, @Param('id', ParseUUIDPipe) id: string) {
    return this.service.getPeriodSummary(req.user as JwtPayload, id);
  }

  @Get('my/records')
  findMyPayrollRecords(@Req() req: AuthenticatedRequest) {
    return this.service.findMyPayrollRecords(req.user as JwtPayload);
  }

  @Get('records/:id')
  findPayrollRecord(@Req() req: AuthenticatedRequest, @Param('id', ParseUUIDPipe) id: string) {
    return this.service.findPayrollRecord(req.user as JwtPayload, id);
  }
}
