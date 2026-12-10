import { addDays, formatLongDate, isIsoDate, requestableRange, shopToday } from './shop-dates';

describe('shop dates', () => {
  it('uses the Tunisian calendar day, one hour ahead of UTC', () => {
    // 23:30 UTC on 10 Dec is already 00:30 on 11 Dec in Tunis.
    expect(shopToday(new Date('2026-12-10T23:30:00Z'))).toBe('2026-12-11');
    expect(shopToday(new Date('2026-12-10T22:30:00Z'))).toBe('2026-12-10');
  });

  it('adds days across month and year ends', () => {
    expect(addDays('2026-12-31', 1)).toBe('2027-01-01');
    expect(addDays('2026-03-01', -1)).toBe('2026-02-28');
  });

  it('offers tomorrow through sixty days ahead', () => {
    expect(requestableRange(new Date('2026-12-10T10:00:00Z'))).toEqual({ min: '2026-12-11', max: '2027-02-08' });
  });

  it('recognises yyyy-mm-dd dates only', () => {
    expect(isIsoDate('2026-12-11')).toBe(true);
    expect(isIsoDate('11/12/2026')).toBe(false);
    expect(isIsoDate(null)).toBe(false);
  });

  it('formats long dates in the chosen language', () => {
    expect(formatLongDate('2026-12-12', 'fr')).toBe('samedi 12 décembre 2026');
    expect(formatLongDate('2026-12-12', 'en')).toBe('Saturday, 12 December 2026');
  });
});
