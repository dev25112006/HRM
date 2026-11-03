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
  NotFoundException,
} from '@nestjs/common';
import { AuthenticatedRequest } from '../auth/auth.types';
import { JwtPayload } from '../auth/crypto';
import { Permissions } from '../auth/decorators/permissions.decorator';
import { AttendanceService } from './attendance.service';
import { CheckInDto } from './dto/check-in.dto';
import { CheckOutDto } from './dto/check-out.dto';
import { UpdateAttendanceDto } from './dto/update-attendance.dto';
import { QueryAttendanceDto } from './dto/query-attendance.dto';
import { CreateShiftDto } from './dto/create-shift.dto';
import { UpdateShiftDto } from './dto/update-shift.dto';
import { AssignShiftDto } from './dto/assign-shift.dto';

@Controller('attendance')
export class AttendanceController {
  constructor(private readonly service: AttendanceService) {}

  @Get()
  @Permissions('attendance.view')
  findAll(@Req() req: AuthenticatedRequest, @Query() query: QueryAttendanceDto) {
    return this.service.findAll(req.user as JwtPayload, query);
  }

  @Get('summary')
  @Permissions('attendance.view')
  summary(@Req() req: AuthenticatedRequest, @Query('date') date?: string) {
    return this.service.summary(req.user as JwtPayload, date);
  }

  @Get('shifts')
  @Permissions('attendance.view')
  listShifts(@Req() req: AuthenticatedRequest) {
    return this.service.listShifts(req.user as JwtPayload);
  }

  @Post('shifts')
  @Permissions('attendance.manage')
  createShift(@Req() req: AuthenticatedRequest, @Body() dto: CreateShiftDto) {
    return this.service.createShift(req.user as JwtPayload, dto);
  }

  @Patch('shifts/:id')
  @Permissions('attendance.manage')
  updateShift(@Req() req: AuthenticatedRequest, @Param('id', ParseUUIDPipe) id: string, @Body() dto: UpdateShiftDto) {
    return this.service.updateShift(req.user as JwtPayload, id, dto);
  }

  @Post('shift-assignments')
  @Permissions('attendance.manage')
  assignShift(@Req() req: AuthenticatedRequest, @Body() dto: AssignShiftDto) {
    return this.service.assignShift(req.user as JwtPayload, dto);
  }

  @Get('employees/:employeeId')
  @Permissions('attendance.view')
  employeeHistory(@Req() req: AuthenticatedRequest, @Param('employeeId', ParseUUIDPipe) employeeId: string, @Query() query: QueryAttendanceDto) {
    return this.service.employeeHistory(req.user as JwtPayload, employeeId, query);
  }

  @Get(':id')
  @Permissions('attendance.view')
  findOne(@Req() req: AuthenticatedRequest, @Param('id', ParseUUIDPipe) id: string) {
    return this.service.findOne(req.user as JwtPayload, id);
  }

  @Post('check-in')
  @Permissions('attendance.checkin')
  checkIn(@Req() req: AuthenticatedRequest, @Body() dto: CheckInDto) {
    return this.service.checkIn(req.user as JwtPayload, dto);
  }

  @Post('check-out')
  @Permissions('attendance.checkout')
  checkOut(@Req() req: AuthenticatedRequest, @Body() dto: CheckOutDto) {
    return this.service.checkOut(req.user as JwtPayload, dto);
  }

  @Patch(':id')
  @Permissions('attendance.manage')
  update(@Req() req: AuthenticatedRequest, @Param('id', ParseUUIDPipe) id: string, @Body() dto: UpdateAttendanceDto) {
    return this.service.update(req.user as JwtPayload, id, dto);
  }
}
