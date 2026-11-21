import {
  IsEnum,
  IsInt,
  IsOptional,
  IsString,
  Max,
  MaxLength,
  Min,
} from "class-validator";
import { Type } from "class-transformer";
import { OrganizationStatus } from "@prisma/client";

export const PLATFORM_ORGANIZATIONS_PAGE_SIZE = 25;
export const PLATFORM_ORGANIZATIONS_MAX_PAGE_SIZE = 100;
export const PLATFORM_ORGANIZATIONS_MAX_PAGE = 10_000;

export class PlatformOrganizationsQueryDto {
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(PLATFORM_ORGANIZATIONS_MAX_PAGE)
  page = 1;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(PLATFORM_ORGANIZATIONS_MAX_PAGE_SIZE)
  limit = PLATFORM_ORGANIZATIONS_PAGE_SIZE;

  @IsOptional()
  @IsString()
  @MaxLength(100)
  search?: string;

  @IsOptional()
  @IsEnum(OrganizationStatus)
  status?: OrganizationStatus;
}
