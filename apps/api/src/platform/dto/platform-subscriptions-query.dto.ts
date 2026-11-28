import { Type } from 'class-transformer';
import { IsIn, IsInt, IsOptional, IsString, Max, MaxLength, Min } from 'class-validator';
import { SubscriptionStatus } from '@prisma/client';

export const PLATFORM_SUBSCRIPTIONS_PAGE_SIZE = 25;
export const PLATFORM_SUBSCRIPTIONS_MAX_PAGE_SIZE = 100;
export const PLATFORM_SUBSCRIPTIONS_MAX_PAGE = 10_000;

export const PLATFORM_SUBSCRIPTION_FILTER_STATUSES = [
  ...Object.values(SubscriptionStatus),
  'EXPIRED',
  'UNASSIGNED',
] as const;

export class PlatformSubscriptionsQueryDto {
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(PLATFORM_SUBSCRIPTIONS_MAX_PAGE)
  page = 1;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(PLATFORM_SUBSCRIPTIONS_MAX_PAGE_SIZE)
  limit = PLATFORM_SUBSCRIPTIONS_PAGE_SIZE;

  @IsOptional()
  @IsString()
  @MaxLength(100)
  search?: string;

  @IsOptional()
  @IsIn(PLATFORM_SUBSCRIPTION_FILTER_STATUSES)
  status?: (typeof PLATFORM_SUBSCRIPTION_FILTER_STATUSES)[number];
}
