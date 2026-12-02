import { Transform, Type } from 'class-transformer';
import { IsBoolean, IsEmail, IsIn, IsNotEmpty, IsNumber, IsOptional, IsString, IsUrl, Max, MaxLength, Min, MinLength } from 'class-validator';

export class PublicJobQueryDto {
  @IsOptional() @IsString() @MaxLength(120) search?: string;
  @IsOptional() @IsString() @MaxLength(120) department?: string;
  @IsOptional() @IsString() @MaxLength(120) location?: string;
  @IsOptional() @IsIn(['FULL_TIME', 'PART_TIME', 'CONTRACT', 'INTERN', 'SEASONAL']) employmentType?: string;
  @IsOptional() @Type(() => Number) @Min(1) page = 1;
  @IsOptional() @Type(() => Number) @Min(1) @Max(50) pageSize = 12;
}

export class PublicJobApplicationDto {
  @Transform(({ value }) => typeof value === 'string' ? value.trim() : value) @IsString() @IsNotEmpty() @MaxLength(100) firstName!: string;
  @Transform(({ value }) => typeof value === 'string' ? value.trim() : value) @IsString() @IsNotEmpty() @MaxLength(100) lastName!: string;
  @Transform(({ value }) => typeof value === 'string' ? value.trim() : value) @IsEmail() @MaxLength(254) email!: string;
  @Transform(({ value }) => typeof value === 'string' ? value.trim() : value) @IsString() @MinLength(7) @MaxLength(40) phone!: string;
  @Transform(({ value }) => typeof value === 'string' ? value.trim() : value) @IsString() @IsNotEmpty() @MaxLength(160) currentLocation!: string;
  @Type(() => Number) @IsNumber({ maxDecimalPlaces: 1 }) @Min(0) @Max(80) experienceYears!: number;
  @IsOptional() @IsString() @MaxLength(80) currentEmploymentStatus?: string;
  @IsOptional() @IsString() @MaxLength(8000) coverLetter?: string;
  @Transform(({ value }) => value === '' ? undefined : value) @IsOptional() @IsUrl({ require_protocol: true }) @MaxLength(500) portfolioUrl?: string;
  @Transform(({ value }) => value === '' ? undefined : value) @IsOptional() @IsUrl({ require_protocol: true }) @MaxLength(500) linkedInUrl?: string;
  @Transform(({ value }) => value === true || value === 'true') @IsBoolean() consent!: boolean;
  @IsOptional() @IsString() @MaxLength(120) utmSource?: string;
  @IsOptional() @IsString() @MaxLength(120) utmMedium?: string;
  @IsOptional() @IsString() @MaxLength(120) utmCampaign?: string;
  @IsOptional() @IsString() @MaxLength(120) referralSource?: string;
  @IsOptional() @IsString() @MaxLength(300) website?: string;
}

export class PublicJobEventDto {
  @IsIn(['VIEW', 'APPLY_CLICK', 'APPLICATION_START']) eventType!: 'VIEW' | 'APPLY_CLICK' | 'APPLICATION_START';
  @IsOptional() @IsString() @MaxLength(120) utmSource?: string;
  @IsOptional() @IsString() @MaxLength(120) utmMedium?: string;
  @IsOptional() @IsString() @MaxLength(120) utmCampaign?: string;
}
