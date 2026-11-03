import {
  IsString,
  IsOptional,
  IsBoolean,
  IsNumber,
  Min,
  Max,
} from 'class-validator';

export class UpdateLeaveTypeDto {
  @IsOptional()
  @IsString()
  code?: string;

  @IsOptional()
  @IsString()
  name?: string;

  @IsOptional()
  @IsString()
  description?: string;

  @IsOptional()
  @IsBoolean()
  paid?: boolean;

  @IsOptional()
  @IsNumber()
  @Min(0)
  @Max(9999.99)
  annualEntitlementDays?: number;

  @IsOptional()
  @IsNumber()
  @Min(0)
  @Max(9999.99)
  carryForwardDays?: number;

  @IsOptional()
  @IsNumber()
  @Min(0)
  maxConsecutiveDays?: number;

  @IsOptional()
  @IsNumber()
  @Min(0)
  advanceNoticeDays?: number;

  @IsOptional()
  @IsBoolean()
  requiresDocument?: boolean;

  @IsOptional()
  @IsBoolean()
  isActive?: boolean;
}

