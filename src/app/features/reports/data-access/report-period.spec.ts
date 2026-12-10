import {
  daysIn,
  describeRange,
  isValidRange,
  matchPreset,
  percentChange,
  presetRange,
  toIsoDate
} from './report-period';

// Thursday 10 December 2026, mid-afternoon local time.
const TODAY = new Date(2026, 11, 10, 15, 30);

describe('report periods', () => {
  it('formats local dates without shifting to UTC', () => {
    expect(toIsoDate(new Date(2026, 0, 1, 0, 15))).toBe('2026-01-01');
  });

  it.each([
    ['today', '2026-12-10', '2026-12-10'],
    ['last7', '2026-12-04', '2026-12-10'],
    ['last30', '2026-11-11', '2026-12-10'],
    ['thisMonth', '2026-12-01', '2026-12-10'],
    ['lastMonth', '2026-11-01', '2026-11-30'],
    ['thisYear', '2026-01-01', '2026-12-10'],
    ['lastYear', '2025-01-01', '2025-12-31']
  ] as const)('%s covers %s → %s', (preset, from, to) => {
    expect(presetRange(preset, TODAY)).toEqual({ from, to });
  });

  it('handles last month across a year boundary', () => {
    expect(presetRange('lastMonth', new Date(2027, 0, 5))).toEqual({ from: '2026-12-01', to: '2026-12-31' });
  });

  it('recognises a preset range, and nothing for a custom one', () => {
    expect(matchPreset({ from: '2026-11-01', to: '2026-11-30' }, TODAY)).toBe('lastMonth');
    expect(matchPreset({ from: '2026-11-03', to: '2026-11-30' }, TODAY)).toBeNull();
  });

  it('counts days inclusively and validates ranges', () => {
    expect(daysIn({ from: '2026-12-01', to: '2026-12-10' })).toBe(10);
    expect(isValidRange({ from: '2026-12-10', to: '2026-12-01' })).toBe(false);
    expect(isValidRange({ from: '2020-01-01', to: '2026-12-10' })).toBe(false);
    expect(isValidRange({ from: 'yesterday', to: '2026-12-10' })).toBe(false);
  });

  it('computes the change against the previous period', () => {
    expect(percentChange(150, 100)).toBe(50);
    expect(percentChange(50, 100)).toBe(-50);
    expect(percentChange(80, 0)).toBeNull();
  });

  it('describes ranges compactly', () => {
    const fmt = (d: Date, p: string) => `${p}|${toIsoDate(d)}`;
    expect(describeRange({ from: '2026-12-10', to: '2026-12-10' }, fmt)).toBe('EEE d MMM y|2026-12-10');
    expect(describeRange({ from: '2026-12-01', to: '2026-12-10' }, fmt)).toBe('d|2026-12-01 – d MMM y|2026-12-10');
    expect(describeRange({ from: '2025-12-15', to: '2026-01-10' }, fmt)).toBe('d MMM y|2025-12-15 – d MMM y|2026-01-10');
  });
});
