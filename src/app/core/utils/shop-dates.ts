/** The atelier is in Tunisia: "today" and the earliest pickup date follow its clock. */
export const SHOP_TIME_ZONE = 'Africa/Tunis';

/** Sweets are made to order: the earliest date is tomorrow, the latest 60 days ahead (same rule as the API). */
export const MIN_LEAD_DAYS = 1;
export const MAX_LEAD_DAYS = 60;

/** Today's date in the shop's time zone, as yyyy-mm-dd. */
export function shopToday(now: Date = new Date()): string {
  // en-CA formats as yyyy-mm-dd.
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: SHOP_TIME_ZONE,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit'
  }).format(now);
}

/** Adds whole days to a yyyy-mm-dd date, without time-zone drift. */
export function addDays(isoDate: string, days: number): string {
  const [y, m, d] = isoDate.split('-').map(Number);
  const date = new Date(Date.UTC(y, m - 1, d + days));
  return date.toISOString().slice(0, 10);
}

export function isIsoDate(value: unknown): value is string {
  return typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value) && !Number.isNaN(Date.parse(value));
}

/** The bounds of the date picker for a requested pickup or delivery date. */
export function requestableRange(now: Date = new Date()): { min: string; max: string } {
  const today = shopToday(now);
  return { min: addDays(today, MIN_LEAD_DAYS), max: addDays(today, MAX_LEAD_DAYS) };
}

/** Formats a yyyy-mm-dd date for display, e.g. "samedi 12 décembre 2026". */
export function formatLongDate(isoDate: string, lang: 'en' | 'fr'): string {
  const [y, m, d] = isoDate.split('-').map(Number);
  return new Intl.DateTimeFormat(lang === 'fr' ? 'fr-FR' : 'en-GB', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
    timeZone: 'UTC'
  }).format(new Date(Date.UTC(y, m - 1, d)));
}
