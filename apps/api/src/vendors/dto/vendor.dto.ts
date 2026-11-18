import { IsDateString, IsEmail, IsEnum, IsInt, IsNumber, IsOptional, IsString, Matches, Max, MaxLength, Min, MinLength } from 'class-validator';
import { Type } from 'class-transformer';
import { VendorStatus } from '@prisma/client';

export class CreateVendorDto {
  @IsString() @MinLength(2) @MaxLength(160) vendorName!: string;
  @IsString() @MinLength(2) @MaxLength(100) category!: string;
  @IsString() @MinLength(2) @MaxLength(160) contactPerson!: string;
  @IsOptional() @IsEmail() @MaxLength(254) email?: string;
  @IsOptional() @IsString() @Matches(/^[+0-9().\-\s]{7,40}$/) @MaxLength(40) phone?: string;
  @IsOptional() @IsString() @MaxLength(500) address?: string;
  @IsOptional() @IsString() @MaxLength(2000) description?: string;
  @IsOptional() @IsEnum(VendorStatus) status?: VendorStatus;
  @IsOptional() @Type(() => Number) @IsNumber({ maxDecimalPlaces: 1 }) @Min(0) @Max(5) rating?: number;
  @IsOptional() @IsString() @MaxLength(4000) notes?: string;
}

export class UpdateVendorDto {
  @IsOptional() @IsString() @MinLength(2) @MaxLength(160) vendorName?: string;
  @IsOptional() @IsString() @MinLength(2) @MaxLength(100) category?: string;
  @IsOptional() @IsString() @MinLength(2) @MaxLength(160) contactPerson?: string;
  @IsOptional() @IsEmail() @MaxLength(254) email?: string | null;
  @IsOptional() @IsString() @Matches(/^[+0-9().\-\s]{7,40}$/) @MaxLength(40) phone?: string | null;
  @IsOptional() @IsString() @MaxLength(500) address?: string | null;
  @IsOptional() @IsString() @MaxLength(2000) description?: string | null;
  @IsOptional() @IsEnum(VendorStatus) status?: VendorStatus;
  @IsOptional() @Type(() => Number) @IsNumber({ maxDecimalPlaces: 1 }) @Min(0) @Max(5) rating?: number | null;
  @IsOptional() @IsString() @MaxLength(4000) notes?: string | null;
}

export class VendorListQueryDto {
  @IsOptional() @Type(() => Number) @IsInt() @Min(1) page = 1;
  @IsOptional() @Type(() => Number) @IsInt() @Min(1) @Max(100) limit = 10;
  @IsOptional() @IsString() @MaxLength(100) search?: string;
  @IsOptional() @IsEnum(VendorStatus) status?: VendorStatus;
  @IsOptional() @IsString() @MaxLength(100) category?: string;
  @IsOptional() @IsDateString() from?: string;
  @IsOptional() @IsDateString() to?: string;
  @IsOptional() @IsString() sortBy?: string;
  @IsOptional() @IsString() sortOrder?: string;
}

export class VendorStatusDto {
  @IsEnum(VendorStatus)
  status!: VendorStatus;
}
