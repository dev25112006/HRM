import { IsEmail, IsObject, IsOptional, IsString, MaxLength, MinLength } from 'class-validator';

export class ProvisionTenantDto {
  @IsString() @MinLength(8) @MaxLength(120)
  orderId!: string;

  @IsString() @MinLength(2) @MaxLength(120)
  organizationName!: string;

  @IsOptional() @IsString() @MaxLength(80)
  organizationSlug?: string;

  @IsEmail()
  ownerEmail!: string;

  @IsString() @MinLength(1) @MaxLength(120)
  ownerName!: string;

  @IsString() @MinLength(2) @MaxLength(60)
  planKey!: string;

  @IsOptional() @IsObject()
  entitlements?: Record<string, unknown>;
}
