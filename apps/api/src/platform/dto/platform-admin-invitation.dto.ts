import { IsEmail, IsString, IsOptional, IsUUID, MinLength, MaxLength, IsInt, Min, Max } from 'class-validator';

export class CreatePlatformAdminInvitationDto {
  @IsEmail()
  email!: string;

  @IsUUID()
  platformRoleId!: string;

  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(30)
  expiresInDays?: number = 7;
}

export class RevokePlatformAdminInvitationDto {
  @IsOptional()
  @IsString()
  @MaxLength(500)
  reason?: string;
}

export class ValidatePlatformAdminInvitationDto {
  @IsString()
  @MinLength(32)
  token!: string;
}

export class AcceptPlatformAdminInvitationDto {
  @IsString()
  @MinLength(32)
  token!: string;

  @IsString()
  @MinLength(8)
  password!: string;

  @IsString()
  @MinLength(8)
  confirmPassword!: string;

  @IsOptional()
  @IsString()
  firstName?: string;

  @IsOptional()
  @IsString()
  lastName?: string;
}
