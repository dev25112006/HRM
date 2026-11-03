import { IsOptional, IsUUID, IsDateString, IsEnum, IsInt, Min, Max, IsNumber, IsString } from 'class-validator';
import { Type } from 'class-transformer';
import { LeaveStatus, LeaveHalfDayPeriod } from '@prisma/client';

export class QueryLeaveApplicationsDto {
  @IsOptional()
  @IsUUID()
  employeeId?: string;

  @IsOptional()
  @IsUUID()
  leaveTypeId?: string;

  @IsOptional()
  @IsEnum(LeaveStatus)
  status?: LeaveStatus;

  @IsOptional()
  @IsDateString()
  dateFrom?: string;

  @IsOptional()
  @IsDateString()
  dateTo?: string;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  page?: number = 1;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  pageSize?: number = 20;
}
