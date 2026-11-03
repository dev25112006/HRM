import { IsString, IsOptional, IsBoolean, IsInt, Min, Max, Matches, IsArray } from 'class-validator';

export class CreateShiftDto {
  @IsString()
  name!: string;

  @Matches(/^\d{2}:\d{2}$/)
  startTime!: string;

  @Matches(/^\d{2}:\d{2}$/)
  endTime!: string;

  @IsOptional()
  @IsBoolean()
  crossesMidnight?: boolean;

  @IsOptional()
  @IsInt()
  @Min(0)
  gracePeriodMinutes?: number;

  @IsOptional()
  @IsInt()
  @Min(0)
  breakMinutes?: number;

  @IsOptional()
  @IsArray()
  @IsInt({ each: true })
  @Min(0, { each: true })
  @Max(6, { each: true })
  workdays?: number[];

  @IsOptional()
  @IsBoolean()
  isActive?: boolean;
}

