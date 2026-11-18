export type LifecycleSubscription = {
  status: string;
  trialEndsAt: Date | null;
  endsAt: Date | null;
  suspensionReason?: string | null;
};

export type SubscriptionLifecycle = {
  effectiveStatus: 'TRIAL' | 'ACTIVE' | 'PAST_DUE' | 'SUSPENDED' | 'CANCELLED' | 'EXPIRED';
  accessRestricted: boolean;
  renewalRequired: boolean;
  intentionallyPaused: boolean;
  expiresAt: Date | null;
  graceEndsAt: Date | null;
};

export function getSubscriptionLifecycle(
  subscription: LifecycleSubscription,
  now = new Date(),
  graceDays = Number(process.env.PAYMENT_GRACE_PERIOD_DAYS ?? 7),
): SubscriptionLifecycle {
  const expiresAt = subscription.status === 'TRIAL' ? subscription.trialEndsAt : subscription.endsAt;
  const safeGraceDays = Number.isSafeInteger(graceDays) && graceDays >= 0 && graceDays <= 30 ? graceDays : 7;

  if (subscription.status === 'TRIAL') {
    const expired = Boolean(expiresAt && expiresAt <= now);
    return { effectiveStatus: expired ? 'EXPIRED' : 'TRIAL', accessRestricted: expired, renewalRequired: expired, intentionallyPaused: false, expiresAt, graceEndsAt: null };
  }

  if (subscription.status === 'ACTIVE' || subscription.status === 'PAST_DUE' || (subscription.status === 'SUSPENDED' && subscription.suspensionReason === 'PAYMENT_OVERDUE')) {
    const due = subscription.status !== 'ACTIVE' || Boolean(expiresAt && expiresAt <= now);
    if (!due) return { effectiveStatus: 'ACTIVE', accessRestricted: false, renewalRequired: false, intentionallyPaused: false, expiresAt, graceEndsAt: null };
    const graceEndsAt = expiresAt ? new Date(expiresAt.getTime() + safeGraceDays * 86_400_000) : null;
    const accessRestricted = !graceEndsAt || now > graceEndsAt;
    return { effectiveStatus: 'PAST_DUE', accessRestricted, renewalRequired: true, intentionallyPaused: false, expiresAt, graceEndsAt };
  }

  if (subscription.status === 'SUSPENDED') {
    return { effectiveStatus: 'SUSPENDED', accessRestricted: true, renewalRequired: false, intentionallyPaused: true, expiresAt, graceEndsAt: null };
  }

  return { effectiveStatus: 'CANCELLED', accessRestricted: true, renewalRequired: false, intentionallyPaused: false, expiresAt, graceEndsAt: null };
}
