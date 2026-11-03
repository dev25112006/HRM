import { IsOptional, IsString, IsBoolean, IsUUID, MinLength, MaxLength } from 'class-validator';

export class UpdatePlatformUserDto {
  @IsOptional()
  @IsString()
  @MinLength(1)
  @MaxLength(80)
  firstName?: string;

  @IsOptional()
  @IsString()
  @MinLength(1)
  @MaxLength(80)
  lastName?: string;

  @IsOptional()
  @IsString()
  @MaxLength(40)
  phone?: string;

  @IsOptional()
  @IsString()
  @MaxLength(500)
  avatarUrl?: string;

  @IsOptional()
  @IsString()
  timeZone?: string;

  @IsOptional()
  @IsString()
  locale?: string;

  @IsOptional()
  @IsUUID()
  platformRoleId?: string;
}

export class UpdatePlatformUserStatusDto {
  @IsBoolean()
  isActive!: boolean;
}
