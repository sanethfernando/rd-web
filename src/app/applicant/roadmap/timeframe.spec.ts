import { parseTimeframe, phasePlan, toWeeks, validateTimeframe } from './timeframe';

describe('timeframe rules', () => {
  it('gives the phase counts from the plan', () => {
    expect(phasePlan(toWeeks(4, 'weeks'))).toEqual({ size: 1, count: 4 });
    expect(phasePlan(toWeeks(3, 'months'))).toEqual({ size: 2, count: 6 });
    expect(phasePlan(toWeeks(6, 'months'))).toEqual({ size: 4, count: 6 });
    expect(phasePlan(10)).toEqual({ size: 2, count: 5 });
  });

  it('rejects values outside the backend limits', () => {
    const check = (timeframeValue: number, timeframeUnit: 'weeks' | 'months', hoursPerWeek = 10) =>
      validateTimeframe({ timeframeValue, timeframeUnit, hoursPerWeek });
    expect(check(52, 'weeks')).toBeNull();
    expect(check(13, 'months')).toBeNull();
    expect(check(0, 'weeks')).not.toBeNull();
    expect(check(53, 'weeks')).not.toBeNull();
    expect(check(14, 'months')).not.toBeNull();
    expect(check(2.5, 'weeks')).not.toBeNull();
    expect(check(4, 'weeks', 0)).not.toBeNull();
    expect(check(4, 'weeks', 61)).not.toBeNull();
  });

  it('reads a timeframe label back', () => {
    expect(parseTimeframe('3 months', 12)).toEqual([3, 'months']);
    expect(parseTimeframe('1 week', 1)).toEqual([1, 'weeks']);
    expect(parseTimeframe('a quarter', 12)).toEqual([12, 'weeks']);
  });
});
