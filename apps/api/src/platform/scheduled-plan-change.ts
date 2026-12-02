import { Prisma } from '@prisma/client';

export const PLAN_CHANGE_STATE_ACTIONS = [
  'subscription.downgrade.scheduled',
  'subscription.downgrade.cancelled',
  'subscription.downgrade.applied',
] as const;

export type ScheduledDowngrade = {
  eventId: string;
  targetPlanId: string;
  targetPlanKey: string;
  targetPlanName: string;
  targetPriceId: string;
  flatMonthlyFeeMinor: number;
  billingInterval: 'MONTHLY' | 'YEARLY';
  seatLimit: number | null;
  employeeLimit: number | null;
  effectiveAt: Date;
};

export async function findLatestPlanChange(
  client: PrismaServiceOrTransaction,
  organizationId: string,
  subscriptionId: string,
) {
  return client.tenantSubscriptionEvent.findFirst({
    where: { organizationId, subscriptionId, action: { in: [...PLAN_CHANGE_STATE_ACTIONS] } },
    orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
  });
}

export function parseScheduledDowngrade(event: { id: string; action: string; newValues: Prisma.JsonValue | null } | null): ScheduledDowngrade | null {
  if (!event || event.action !== 'subscription.downgrade.scheduled' || !event.newValues || typeof event.newValues !== 'object' || Array.isArray(event.newValues)) return null;
  const value = event.newValues as Record<string, unknown>;
  const effectiveAt = typeof value.effectiveAt === 'string' ? new Date(value.effectiveAt) : new Date(Number.NaN);
  const billingInterval = value.billingInterval === 'YEARLY' ? 'YEARLY' : 'MONTHLY';
  if (typeof value.targetPlanId !== 'string' || typeof value.targetPlanKey !== 'string' || typeof value.targetPlanName !== 'string' ||
    typeof value.targetPriceId !== 'string' || !Number.isSafeInteger(value.flatMonthlyFeeMinor) ||
    (value.seatLimit !== null && (!Number.isSafeInteger(value.seatLimit) || typeof value.seatLimit !== 'number')) || Number.isNaN(effectiveAt.getTime())) return null;
  return {
    eventId: event.id,
    targetPlanId: value.targetPlanId,
    targetPlanKey: value.targetPlanKey,
    targetPlanName: value.targetPlanName,
    targetPriceId: value.targetPriceId,
    flatMonthlyFeeMinor: value.flatMonthlyFeeMinor as number,
    billingInterval,
    seatLimit: value.seatLimit as number | null,
    employeeLimit: typeof value.employeeLimit === 'number' && Number.isSafeInteger(value.employeeLimit) ? value.employeeLimit : null,
    effectiveAt,
  };
}

type PrismaServiceOrTransaction = Prisma.TransactionClient | {
  tenantSubscriptionEvent: Prisma.TransactionClient['tenantSubscriptionEvent'];
};
