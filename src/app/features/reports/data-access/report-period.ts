/** An inclusive range of calendar days, as `yyyy-MM-dd` strings (the API's format). */
export interface DateRange {
  from: string;
  to: string;
}

export type PeriodPreset =
  | 'today'
  | 'last7'
  | 'last30'
  | 'thisMonth'
  | 'lastMonth'
  | 'thisYear'
  | 'lastYear';

export const PERIOD_PRESETS: { id: PeriodPreset; label: string }[] = [
  { id: 'today', label: 'Today' },
  { id: 'last7', label: 'Last 7 days' },
  { id: 'last30', label: 'Last 30 days' },
  { id: 'thisMonth', label: 'This month' },
  { id: 'lastMonth', label: 'Last month' },
  { id: 'thisYear', label: 'This year' },
  { id: 'lastYear', label: 'Last year' }
];

/** The longest period the API accepts. */
export const MAX_PERIOD_DAYS = 1096;

const pad = (n: number) => String(n).padStart(2, '0');

/** Local calendar date as `yyyy-MM-dd` (never via toISOString, which shifts to UTC). */
export function toIsoDate(date: Date): string {
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

/** `yyyy-MM-dd` → local midnight. */
export function parseIsoDate(value: string): Date {
  const [y, m, d] = value.split('-').map(Number);
  return new Date(y, m - 1, d);
}

export function isIsoDate(value: unknown): value is string {
  return typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value) && !isNaN(parseIsoDate(value).getTime());
}

export function daysIn(range: DateRange): number {
  const ms = parseIsoDate(range.to).getTime() - parseIsoDate(range.from).getTime();
  return Math.round(ms / 86_400_000) + 1;
}

export function isValidRange(range: DateRange): boolean {
  if (!isIsoDate(range.from) || !isIsoDate(range.to)) {
    return false;
  }
  const days = daysIn(range);
  return days >= 1 && days <= MAX_PERIOD_DAYS;
}

export function presetRange(preset: PeriodPreset, today: Date = new Date()): DateRange {
  const y = today.getFullYear();
  const m = today.getMonth();
  const d = today.getDate();
  const range = (from: Date, to: Date): DateRange => ({ from: toIsoDate(from), to: toIsoDate(to) });

  switch (preset) {
    case 'today':
      return range(today, today);
    case 'last7':
      return range(new Date(y, m, d - 6), today);
    case 'last30':
      return range(new Date(y, m, d - 29), today);
    case 'thisMonth':
      return range(new Date(y, m, 1), today);
    case 'lastMonth':
      return range(new Date(y, m - 1, 1), new Date(y, m, 0));
    case 'thisYear':
      return range(new Date(y, 0, 1), today);
    case 'lastYear':
      return range(new Date(y - 1, 0, 1), new Date(y - 1, 11, 31));
  }
}

/** The preset a range corresponds to, if any (so the matching chip lights up). */
export function matchPreset(range: DateRange, today: Date = new Date()): PeriodPreset | null {
  const match = PERIOD_PRESETS.find((p) => {
    const candidate = presetRange(p.id, today);
    return candidate.from === range.from && candidate.to === range.to;
  });
  return match?.id ?? null;
}

/** Relative change in percent, or `null` when there is nothing to compare with. */
export function percentChange(current: number, previous: number): number | null {
  if (previous === 0) {
    return null;
  }
  return ((current - previous) / previous) * 100;
}

/** "Thu 10 Dec 2026", "1 – 10 Dec 2026", "28 Nov – 10 Dec 2026" or "15 Dec 2025 – 10 Jan 2026". */
export function describeRange(range: DateRange, format: (date: Date, pattern: string) => string): string {
  const from = parseIsoDate(range.from);
  const to = parseIsoDate(range.to);
  if (range.from === range.to) {
    return format(from, 'EEE d MMM y');
  }
  if (from.getFullYear() !== to.getFullYear()) {
    return `${format(from, 'd MMM y')} – ${format(to, 'd MMM y')}`;
  }
  if (from.getMonth() !== to.getMonth()) {
    return `${format(from, 'd MMM')} – ${format(to, 'd MMM y')}`;
  }
  return `${format(from, 'd')} – ${format(to, 'd MMM y')}`;
}
