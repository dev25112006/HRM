import { BadRequestException } from '@nestjs/common';

export function getConfiguredUserLimit(entitlements: unknown): number | null {
  if (!entitlements || typeof entitlements !== 'object' || Array.isArray(entitlements)) return null;
  const values = entitlements as Record<string, unknown>;
  const limit = values.maxUsers;
  return typeof limit === 'number' && Number.isSafeInteger(limit) && limit >= 0 ? limit : null;
}

export function getConfiguredEmployeeLimit(entitlements: unknown): number | null {
  if (!entitlements || typeof entitlements !== 'object' || Array.isArray(entitlements)) return null;
  const values = entitlements as Record<string, unknown>;
  // Prefer the workforce limit; fall back to legacy fields for existing plans.
  const limit = values.maxEmployees ?? values.employeeLimit ?? values.maxUsers;
  return typeof limit === 'number' && Number.isSafeInteger(limit) && limit >= 0 ? limit : null;
}

export function getPerUserMonthlyFeeMinor(entitlements: unknown): number {
  if (!entitlements || typeof entitlements !== 'object' || Array.isArray(entitlements)) return 0;
  const fee = (entitlements as Record<string, unknown>).perUserMonthlyFeeMinor;
  return typeof fee === 'number' && Number.isSafeInteger(fee) && fee >= 0 ? fee : 0;
}

export function calculateMonthlyTotalMinor(flatMonthlyFeeMinor: number, perUserMonthlyFeeMinor: number, billableUsers: number): number {
  if (![flatMonthlyFeeMinor, perUserMonthlyFeeMinor, billableUsers].every(Number.isSafeInteger) || flatMonthlyFeeMinor < 0 || perUserMonthlyFeeMinor < 0 || billableUsers < 0) {
    throw new BadRequestException('INVALID_SUBSCRIPTION_BILLING_INPUT');
  }
  const total = BigInt(flatMonthlyFeeMinor) + BigInt(perUserMonthlyFeeMinor) * BigInt(billableUsers);
  if (total > BigInt(Number.MAX_SAFE_INTEGER)) throw new BadRequestException('SUBSCRIPTION_AMOUNT_EXCEEDS_SAFE_INTEGER');
  return Number(total);
}

export function calculateBillingTotalMinor(
  planPriceMinor: number,
  perUserMonthlyFeeMinor: number,
  billableUsers: number,
  interval: 'MONTHLY' | 'YEARLY',
): number {
  if (![planPriceMinor, perUserMonthlyFeeMinor, billableUsers].every(Number.isSafeInteger) || planPriceMinor < 0 || perUserMonthlyFeeMinor < 0 || billableUsers < 0) {
    throw new BadRequestException('INVALID_SUBSCRIPTION_BILLING_INPUT');
  }
  const months = interval === 'MONTHLY' ? 1 : interval === 'YEARLY' ? 12 : 0;
  if (months === 0) throw new BadRequestException('SUBSCRIPTION_REQUIRES_MONTHLY_OR_YEARLY_PRICE');
  const total = BigInt(planPriceMinor) + BigInt(perUserMonthlyFeeMinor) * BigInt(billableUsers) * BigInt(months);
  if (total > BigInt(Number.MAX_SAFE_INTEGER)) throw new BadRequestException('SUBSCRIPTION_AMOUNT_EXCEEDS_SAFE_INTEGER');
  return Number(total);
}
