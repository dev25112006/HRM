import { IsOptional, IsUUID, IsDateString, IsEnum, IsString } from 'class-validator';
import { Type as TransformType } from 'class-transformer';
import { LeaveHalfDayPeriod } from '@prisma/client';

export class CreateLeaveApplicationDto {
  @IsOptional()
  @IsUUID()
  employeeId?: string;

  @IsUUID()
  leaveTypeId!: string;

  @IsDateString()
  startDate!: string;

  @IsDateString()
  endDate!: string;

  @IsOptional()
  @IsEnum(LeaveHalfDayPeriod)
  halfDayPeriod?: LeaveHalfDayPeriod;

  @IsString()
  reason!: string;
}
