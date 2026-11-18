import { BadRequestException } from '@nestjs/common';
import { Prisma } from '@prisma/client';

const SUPPORTED_ENTITLEMENT_KEYS = new Set(['maxEmployees', 'employeeLimit', 'maxStorageMb', 'modules']);

export function validatePlanEntitlements(value: unknown): Prisma.InputJsonValue {
  if (!value || typeof value !== 'object' || Array.isArray(value)) throw new BadRequestException('PLAN_ENTITLEMENTS_MUST_BE_AN_OBJECT');
  const entitlements = value as Record<string, unknown>;
  for (const key of Object.keys(entitlements)) {
    if (!SUPPORTED_ENTITLEMENT_KEYS.has(key)) throw new BadRequestException(`UNSUPPORTED_PLAN_ENTITLEMENT:${key}`);
  }
  for (const key of ['maxEmployees', 'employeeLimit', 'maxStorageMb']) {
    const limit = entitlements[key];
    if (limit !== undefined && limit !== null && (typeof limit !== 'number' || !Number.isSafeInteger(limit) || limit < 0)) {
      throw new BadRequestException(`INVALID_PLAN_ENTITLEMENT:${key}`);
    }
  }
  if (entitlements.modules !== undefined && (!Array.isArray(entitlements.modules) || !entitlements.modules.every((item) => typeof item === 'string' && item.trim().length > 0))) {
    throw new BadRequestException('INVALID_PLAN_ENTITLEMENT:modules');
  }
  return entitlements as Prisma.InputJsonValue;
}

export function assertSellablePlan(entitlements: unknown, activePriceCount: number) {
  const normalized = validatePlanEntitlements(entitlements);
  if (activePriceCount < 1) throw new BadRequestException('AN_ACTIVE_PRICE_IS_REQUIRED_BEFORE_ACTIVATING_A_PLAN');
  const modules = (normalized as Record<string, unknown>).modules;
  if (!Array.isArray(modules) || modules.length === 0) throw new BadRequestException('CONFIGURE_SUPPORTED_MODULE_ENTITLEMENTS_BEFORE_ACTIVATING_A_PLAN');
}
