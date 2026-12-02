import { calculateBillingTotalMinor, calculateMonthlyTotalMinor, getConfiguredEmployeeLimit, getConfiguredUserLimit, getPerUserMonthlyFeeMinor } from './subscription-billing';

describe('subscription billing', () => {
  it('calculates monthly totals with integer minor units', () => {
    expect(calculateMonthlyTotalMinor(269900, 4900, 1)).toBe(274800);
    expect(calculateMonthlyTotalMinor(269900, 4900, 2)).toBe(279700);
    expect(calculateMonthlyTotalMinor(269900, 4900, 5)).toBe(294400);
    expect(calculateMonthlyTotalMinor(269900, 4900, 15)).toBe(343400);
    expect(calculateMonthlyTotalMinor(599900, 5900, 1)).toBe(605800);
    expect(calculateMonthlyTotalMinor(599900, 5900, 2)).toBe(611700);
    expect(calculateMonthlyTotalMinor(599900, 5900, 5)).toBe(629400);
    expect(calculateMonthlyTotalMinor(599900, 5900, 10)).toBe(658900);
    expect(calculateMonthlyTotalMinor(599900, 5900, 20)).toBe(717900);
    expect(calculateMonthlyTotalMinor(599900, 5900, 30)).toBe(776900);
    expect(calculateMonthlyTotalMinor(599900, 5900, 60)).toBe(953900);
  });

  it('reads configured user caps and per-user fees', () => {
    expect(getConfiguredUserLimit({ maxUsers: 15 })).toBe(15);
    expect(getConfiguredUserLimit({ maxEmployees: 50 })).toBeNull();
    expect(getConfiguredEmployeeLimit({ maxEmployees: 15, maxUsers: 10 })).toBe(15);
    expect(getConfiguredEmployeeLimit({ maxUsers: 50 })).toBe(50);
    expect(getPerUserMonthlyFeeMinor({ perUserMonthlyFeeMinor: 5900 })).toBe(5900);
    expect(getConfiguredUserLimit({})).toBeNull();
  });

  it('uses the selected monthly or yearly price and bills per-user fees by cycle', () => {
    expect(calculateBillingTotalMinor(269900, 4900, 3, 'MONTHLY')).toBe(284600);
    expect(calculateBillingTotalMinor(2966600, 4900, 3, 'YEARLY')).toBe(3143000);
    expect(calculateBillingTotalMinor(6599900, 5900, 5, 'YEARLY')).toBe(6953900);
    expect(269900 * 12 - 2966600).toBe(272200);
    expect(599900 * 12 - 6599900).toBe(598900);
  });
});
