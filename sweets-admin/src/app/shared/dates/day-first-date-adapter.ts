import { Injectable, Provider } from '@angular/core';
import { DateAdapter, MAT_DATE_LOCALE, NativeDateAdapter, provideNativeDateAdapter } from '@angular/material/core';

const DAY_FIRST = /^\s*(\d{1,2})[/.\-](\d{1,2})[/.\-](\d{2}|\d{4})\s*$/;

/**
 * The native adapter displays dates in the configured locale but parses typed text
 * with `Date.parse`, which reads "01/12/2026" as 12 January. This adapter reads
 * typed dates day first (01/12/2026 = 1 December), as they are written in Tunisia.
 */
@Injectable()
export class DayFirstDateAdapter extends NativeDateAdapter {
  override parse(value: unknown, parseFormat?: unknown): Date | null {
    if (typeof value === 'string') {
      const match = DAY_FIRST.exec(value);
      if (match) {
        const day = Number(match[1]);
        const month = Number(match[2]);
        const year = match[3].length === 2 ? 2000 + Number(match[3]) : Number(match[3]);
        const date = new Date(year, month - 1, day);
        // Reject impossible dates such as 31/02 instead of letting them roll over.
        const valid = date.getFullYear() === year && date.getMonth() === month - 1 && date.getDate() === day;
        return valid ? date : this.invalid();
      }
    }
    return super.parse(value, parseFormat);
  }
}

/** Day-first date input and en-GB display (dd/mm/yyyy) for Material datepickers. */
export function provideDayFirstDates(): Provider[] {
  return [
    provideNativeDateAdapter(),
    { provide: DateAdapter, useClass: DayFirstDateAdapter },
    { provide: MAT_DATE_LOCALE, useValue: 'en-GB' }
  ];
}
