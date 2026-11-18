import { getSubscriptionLifecycle } from './subscription-lifecycle';

describe('getSubscriptionLifecycle', () => {
  const now = new Date('2026-05-20T12:00:00.000Z');

  it('restricts a trial only after its server-side end date', () => {
    expect(getSubscriptionLifecycle({ status: 'TRIAL', trialEndsAt: new Date('2026-05-21'), endsAt: null }, now).accessRestricted).toBe(false);
    expect(getSubscriptionLifecycle({ status: 'TRIAL', trialEndsAt: new Date('2026-05-19'), endsAt: null }, now)).toMatchObject({ effectiveStatus: 'EXPIRED', renewalRequired: true, accessRestricted: true });
  });

  it('keeps an overdue subscription in access during grace, then restricts it', () => {
    const subscription = { status: 'PAST_DUE', trialEndsAt: null, endsAt: new Date('2026-05-15T12:00:00.000Z') };
    expect(getSubscriptionLifecycle(subscription, now, 7)).toMatchObject({ effectiveStatus: 'PAST_DUE', accessRestricted: false, renewalRequired: true });
    expect(getSubscriptionLifecycle(subscription, new Date('2026-05-23T12:00:01.000Z'), 7).accessRestricted).toBe(true);
  });

  it('distinguishes an intentional admin pause from payment overdue', () => {
    expect(getSubscriptionLifecycle({ status: 'SUSPENDED', suspensionReason: 'ADMIN_PAUSE', trialEndsAt: null, endsAt: null }, now)).toMatchObject({ effectiveStatus: 'SUSPENDED', intentionallyPaused: true, renewalRequired: false, accessRestricted: true });
    expect(getSubscriptionLifecycle({ status: 'SUSPENDED', suspensionReason: 'PAYMENT_OVERDUE', trialEndsAt: null, endsAt: new Date('2026-05-18') }, now)).toMatchObject({ effectiveStatus: 'PAST_DUE', intentionallyPaused: false, renewalRequired: true });
  });
});
