import {
  IsString,
  IsOptional,
  IsBoolean,
  IsNumber,
  Min,
  Max,
  IsNotEmpty,
  MaxLength,
} from 'class-validator';
import { Transform } from 'class-transformer';

export class UpdateLeaveTypeDto {
  @IsOptional()
  @IsString()
  @IsNotEmpty()
  @MaxLength(24)
  @Transform(({ value }) => typeof value === 'string' ? value.trim().toUpperCase() : value)
  code?: string;

  @IsOptional()
  @IsString()
  @IsNotEmpty()
  @MaxLength(100)
  @Transform(({ value }) => typeof value === 'string' ? value.trim() : value)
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

