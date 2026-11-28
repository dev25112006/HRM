import { BadRequestException } from '@nestjs/common';

export function getConfiguredUserLimit(entitlements: unknown): number | null {
  if (!entitlements || typeof entitlements !== 'object' || Array.isArray(entitlements)) return null;
  const values = entitlements as Record<string, unknown>;
  const limit = values.maxUsers ?? values.maxEmployees ?? values.employeeLimit;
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
