import { IsEmail, IsIn, IsOptional, IsString, IsUUID, MaxLength, MinLength } from 'class-validator';

export class CreateProvisionedAdminDto {
  @IsString() @MinLength(2) @MaxLength(120)
  organizationName!: string;

  @IsEmail() @MaxLength(254)
  organizationEmail!: string;

  @IsString() @MinLength(2) @MaxLength(120)
  adminFullName!: string;

  @IsEmail() @MaxLength(254)
  adminEmail!: string;

  @IsOptional() @IsString() @MinLength(12) @MaxLength(128)
  temporaryPassword?: string;

  @IsUUID()
  planId!: string;

  @IsIn(['ACTIVE', 'SUSPENDED', 'CLOSED'])
  organizationStatus!: 'ACTIVE' | 'SUSPENDED' | 'CLOSED';
}

export class ResendProvisionedAdminCredentialsDto {
  @IsOptional() @IsString() @MinLength(12) @MaxLength(128)
  temporaryPassword?: string;
}
