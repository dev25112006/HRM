import {
  Controller,
  Get,
  Post,
  Patch,
  Body,
  Param,
  Query,
  Req,
  ParseUUIDPipe,
} from '@nestjs/common';
import { AuthenticatedRequest } from '../auth/auth.types';
import { JwtPayload } from '../auth/crypto';
import { Permissions } from '../auth/decorators/permissions.decorator';
import { LeaveService } from './leave.service';
import { CreateLeaveTypeDto } from './dto/create-leave-type.dto';
import { UpdateLeaveTypeDto } from './dto/update-leave-type.dto';
import { QueryLeaveTypesDto } from './dto/query-leave-types.dto';
import { QueryLeaveBalancesDto } from './dto/query-leave-balances.dto';
import { AdjustBalanceDto } from './dto/adjust-balance.dto';
import { ApproveLeaveDto } from './dto/approve-leave.dto';
import { RejectLeaveDto } from './dto/reject-leave.dto';
import { CancelLeaveDto } from './dto/cancel-leave.dto';
import { CreateLeaveApplicationDto } from './dto/create-leave-application.dto';
import { QueryLeaveApplicationsDto } from './dto/query-leave-applications.dto';

@Controller('leave')
export class LeaveController {
  constructor(private readonly service: LeaveService) {}

  // ---- Leave types ----

  @Get('types')
  @Permissions('leave.view')
  listLeaveTypes(@Req() req: AuthenticatedRequest, @Query() query: QueryLeaveTypesDto) {
    return this.service.listLeaveTypes(req.user as JwtPayload, query);
  }

  @Post('types')
  @Permissions('leave.manage.types')
  createLeaveType(@Req() req: AuthenticatedRequest, @Body() dto: CreateLeaveTypeDto) {
    return this.service.createLeaveType(req.user as JwtPayload, dto);
  }

  @Patch('types/:id')
  @Permissions('leave.manage.types')
  updateLeaveType(@Req() req: AuthenticatedRequest, @Param('id', ParseUUIDPipe) id: string, @Body() dto: UpdateLeaveTypeDto) {
    return this.service.updateLeaveType(req.user as JwtPayload, id, dto);
  }

  @Patch('types/:id/delete')
  @Permissions('leave.manage.types')
  deleteLeaveType(@Req() req: AuthenticatedRequest, @Param('id', ParseUUIDPipe) id: string) {
    return this.service.deleteLeaveType(req.user as JwtPayload, id);
  }

  // ---- Leave balances ----

  @Get('balances')
  @Permissions('leave.view')
  listBalances(@Req() req: AuthenticatedRequest, @Query() query: QueryLeaveBalancesDto) {
    return this.service.listBalances(req.user as JwtPayload, query);
  }

  @Get('balances/:employeeId')
  @Permissions('leave.view')
  employeeBalances(@Req() req: AuthenticatedRequest, @Param('employeeId', ParseUUIDPipe) employeeId: string) {
    return this.service.getEmployeeBalances(req.user as JwtPayload, employeeId);
  }

  @Post('balances/adjust')
  @Permissions('leave.manage.balances')
  adjustBalance(@Req() req: AuthenticatedRequest, @Body() dto: AdjustBalanceDto) {
    return this.service.adjustBalance(req.user as JwtPayload, dto);
  }

  // ---- Leave applications ----

  @Get('applications')
  @Permissions('leave.view')
  listApplications(@Req() req: AuthenticatedRequest, @Query() query: QueryLeaveApplicationsDto) {
    return this.service.listApplications(req.user as JwtPayload, query);
  }

  @Get('applications/:id')
  @Permissions('leave.view')
  getApplication(@Req() req: AuthenticatedRequest, @Param('id', ParseUUIDPipe) id: string) {
    return this.service.getApplication(req.user as JwtPayload, id);
  }

  @Post('applications')
  @Permissions('leave.request')
  createApplication(@Req() req: AuthenticatedRequest, @Body() dto: CreateLeaveApplicationDto) {
    return this.service.createApplication(req.user as JwtPayload, dto);
  }
  // ---- Leave approvals ----

  @Get('approvals/pending')
  @Permissions('leave.approve')
  listPendingApprovals(@Req() req: AuthenticatedRequest) {
    return this.service.listPendingApprovals(req.user as JwtPayload);
  }

  @Post('applications/:id/approve')
  @Permissions('leave.approve')
  approveApplication(
    @Req() req: AuthenticatedRequest,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: ApproveLeaveDto,
  ) {
    return this.service.approveApplication(req.user as JwtPayload, id, dto.comment);
  }

  @Post('applications/:id/reject')
  @Permissions('leave.approve')
  rejectApplication(
    @Req() req: AuthenticatedRequest,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: RejectLeaveDto,
  ) {
    return this.service.rejectApplication(req.user as JwtPayload, id, dto.reason);
  }

  @Post('applications/:id/cancel')
  @Permissions('leave.cancel')
  cancelApplication(
    @Req() req: AuthenticatedRequest,
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: CancelLeaveDto,
  ) {
    return this.service.cancelApplication(req.user as JwtPayload, id, dto.reason);
  }

}
