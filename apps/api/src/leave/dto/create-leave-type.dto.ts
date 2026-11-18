import { IsString, IsOptional, IsBoolean, IsNumber, Min, Max, IsNotEmpty, MaxLength } from 'class-validator';
import { Transform } from 'class-transformer';

export class CreateLeaveTypeDto {
  @IsString()
  @IsNotEmpty()
  @MaxLength(24)
  @Transform(({ value }) => typeof value === 'string' ? value.trim().toUpperCase() : value)
  code!: string;

  @IsString()
  @IsNotEmpty()
  @MaxLength(100)
  @Transform(({ value }) => typeof value === 'string' ? value.trim() : value)
  name!: string;

  @IsOptional()
  @IsString()
  description?: string;

  @IsBoolean()
  paid!: boolean;

  @IsNumber()
  @Min(0)
  @Max(9999.99)
  annualEntitlementDays!: number;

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
  advanceNoticeDays?: number = 0;

  @IsOptional()
  @IsBoolean()
  requiresDocument?: boolean = false;

  @IsOptional()
  @IsBoolean()
  isActive?: boolean = true;
}
