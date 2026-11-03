import { IsString, IsOptional, IsBoolean, IsNumber, Min, Max } from 'class-validator';

export class CreateLeaveTypeDto {
  @IsString()
  code!: string;

  @IsString()
  name!: string;

  @IsOptional()
  @IsString()
  description?: string;

  @IsOptional()
  @IsBoolean()
  paid?: boolean = true;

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
  advanceNoticeDays?: number = 0;

  @IsOptional()
  @IsBoolean()
  requiresDocument?: boolean = false;

  @IsOptional()
  @IsBoolean()
  isActive?: boolean = true;
}
