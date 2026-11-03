import { IsString, IsOptional, IsEmail, IsUUID, MinLength, MaxLength, IsInt, Min, Max } from 'class-validator';

export class ProvisionOrganizationDto {
  @IsString()
  @MinLength(2)
  @MaxLength(120)
  name!: string;

  @IsOptional()
  @IsString()
  @MaxLength(80)
  slug?: string;

  @IsEmail()
  adminEmail!: string;

  @IsOptional()
  @IsString()
  planKey?: string;
}

export class CreateInvitationDto {
  @IsUUID()
  organizationId!: string;

  @IsEmail()
  email!: string;

  @IsOptional()
  @IsUUID()
  roleId?: string;

  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(30)
  expiresInDays?: number = 7;
}

export class AcceptInvitationDto {
  @IsString()
  @MinLength(32)
  token!: string;

  @IsString()
  @MinLength(8)
  password!: string;

  @IsOptional()
  @IsString()
  firstName?: string;

  @IsOptional()
  @IsString()
  lastName?: string;
}

export class RevokeInvitationDto {
  @IsOptional()
  @IsString()
  reason?: string;
}

export class PublicDemoRequestDto {
  @IsString()
  @MinLength(2)
  @MaxLength(120)
  name!: string;

  @IsEmail()
  email!: string;

  @IsString()
  @MinLength(2)
  @MaxLength(120)
  company!: string;

  @IsOptional()
  @IsString()
  @MaxLength(40)
  phone?: string;

  @IsOptional()
  @IsString()
  @MaxLength(2000)
  message?: string;
}

export class CreateSubscriptionPlanDto {
  @IsString()
  @MinLength(2)
  @MaxLength(60)
  key!: string;

  @IsString()
  @MinLength(2)
  @MaxLength(120)
  name!: string;

  @IsOptional()
  @IsString()
  @MaxLength(500)
  description?: string;

  @IsOptional()
  isActive?: boolean;
}

export class UpdateSubscriptionPlanDto {
  @IsOptional()
  @IsString()
  @MinLength(2)
  @MaxLength(120)
  name?: string;

  @IsOptional()
  @IsString()
  @MaxLength(500)
  description?: string;

  @IsOptional()
  isActive?: boolean;
}

export class AssignSubscriptionDto {
  @IsString()
  planKey!: string;

  @IsOptional()
  trialEndsAt?: string;
}

export class UpdateSubscriptionStatusDto {
  @IsString()
  status!: string;
}
