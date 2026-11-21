import { calculateMonthlyTotalMinor, getConfiguredUserLimit, getPerUserMonthlyFeeMinor } from './subscription-billing';

describe('subscription billing', () => {
  it('calculates monthly totals with integer minor units', () => {
    expect(calculateMonthlyTotalMinor(139900, 4500, 1)).toBe(144400);
    expect(calculateMonthlyTotalMinor(139900, 4500, 2)).toBe(148900);
    expect(calculateMonthlyTotalMinor(139900, 4500, 5)).toBe(162400);
    expect(calculateMonthlyTotalMinor(139900, 4500, 10)).toBe(184900);
    expect(calculateMonthlyTotalMinor(279900, 5900, 1)).toBe(285800);
    expect(calculateMonthlyTotalMinor(279900, 5900, 2)).toBe(291700);
    expect(calculateMonthlyTotalMinor(279900, 5900, 5)).toBe(309400);
    expect(calculateMonthlyTotalMinor(279900, 5900, 10)).toBe(338900);
    expect(calculateMonthlyTotalMinor(279900, 5900, 20)).toBe(397900);
    expect(calculateMonthlyTotalMinor(279900, 5900, 30)).toBe(456900);
    expect(calculateMonthlyTotalMinor(279900, 5900, 50)).toBe(574900);
  });

  it('reads configured user caps and per-user fees', () => {
    expect(getConfiguredUserLimit({ maxUsers: 10 })).toBe(10);
    expect(getConfiguredUserLimit({ maxEmployees: 50 })).toBe(50);
    expect(getPerUserMonthlyFeeMinor({ perUserMonthlyFeeMinor: 5900 })).toBe(5900);
    expect(getConfiguredUserLimit({})).toBeNull();
  });
});
