import { Pipe, PipeTransform } from '@angular/core';

const FORMATTER = new Intl.NumberFormat('fr-TN', {
  minimumFractionDigits: 3,
  maximumFractionDigits: 3
});

const COMPACT = new Intl.NumberFormat('fr-TN', {
  minimumFractionDigits: 0,
  maximumFractionDigits: 0
});

/**
 * Formats an amount in Tunisian dinars. The dinar has 1000 millimes, so prices
 * are shown with three decimals (`12,500 DT`); `compact` drops them for KPIs.
 */
@Pipe({ name: 'tnd' })
export class TndPipe implements PipeTransform {
  transform(value: number | null | undefined, mode: 'full' | 'compact' = 'full'): string {
    if (value === null || value === undefined || Number.isNaN(value)) {
      return '—';
    }
    const formatted = mode === 'compact' ? COMPACT.format(value) : FORMATTER.format(value);
    return `${formatted} DT`;
  }
}
