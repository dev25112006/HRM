import { IsOptional, IsUUID, IsString, IsNumber, IsDateString, Min, Max } from 'class-validator';
import { Type } from 'class-transformer';

export class CheckOutDto {
  @IsOptional() @Type(() => Number) @IsNumber() @Min(-90) @Max(90)
  latitude?: number;

  @IsOptional() @Type(() => Number) @IsNumber() @Min(-180) @Max(180)
  longitude?: number;

  @IsOptional() @Type(() => Number) @IsNumber() @Min(0) @Max(100000)
  accuracy?: number;

  @IsOptional() @IsDateString()
  locationCapturedAt?: string;
  @IsOptional()
  @IsUUID()
  employeeId?: string;

  @IsOptional()
  @IsString()
  notes?: string;
}
