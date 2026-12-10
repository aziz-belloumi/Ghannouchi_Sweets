import { computed, inject } from '@angular/core';
import { patchState, signalStore, withComputed, withHooks, withMethods, withState } from '@ngrx/signals';
import { rxMethod } from '@ngrx/signals/rxjs-interop';
import { EMPTY, catchError, pipe, switchMap, tap } from 'rxjs';
import { extractApiError } from '../../../core/http/api-error';
import { ReportBasis, SalesReport } from '../../../core/models/api.models';
import {
  setError,
  setFulfilled,
  setPending,
  withRequestStatus
} from '../../../core/state/with-request-status';
import {
  DateRange,
  PeriodPreset,
  daysIn,
  isValidRange,
  matchPreset,
  percentChange,
  presetRange
} from './report-period';
import { ReportsApi } from './reports.api';

interface ReportsState {
  range: DateRange;
  basis: ReportBasis;
  report: SalesReport | null;
}

/**
 * Sales report for a chosen period. Changing the period or the basis reloads the
 * report; an older request still in flight is cancelled (switchMap).
 */
export const ReportsStore = signalStore(
  withState<ReportsState>({ range: presetRange('last30'), basis: 'Booked', report: null }),
  withRequestStatus(),
  withComputed(({ range, basis, report }) => ({
    query: computed(() => ({ range: range(), basis: basis() })),
    preset: computed(() => matchPreset(range())),
    days: computed(() => daysIn(range())),
    /** Change versus the previous period of the same length, per figure (null = nothing to compare). */
    deltas: computed(() => {
      const r = report();
      if (!r) {
        return null;
      }
      const now = r.totals;
      const before = r.previousTotals;
      return {
        revenue: percentChange(now.revenue, before.revenue),
        orders: percentChange(now.orders, before.orders),
        averageOrderValue: percentChange(now.averageOrderValue, before.averageOrderValue),
        pieces: percentChange(now.pieces, before.pieces),
        customers: percentChange(now.customers, before.customers)
      };
    })
  })),
  withMethods((store, api = inject(ReportsApi)) => ({
    load: rxMethod<{ range: DateRange; basis: ReportBasis }>(
      pipe(
        tap(() => patchState(store, setPending())),
        switchMap(({ range, basis }) =>
          api.sales(range, basis).pipe(
            tap((report) => patchState(store, { report }, setFulfilled())),
            catchError((err) => {
              patchState(store, setError(extractApiError(err)));
              return EMPTY;
            })
          )
        )
      )
    ),
    setRange(range: DateRange): void {
      if (isValidRange(range)) {
        patchState(store, { range });
      }
    },
    setPreset(preset: PeriodPreset): void {
      patchState(store, { range: presetRange(preset) });
    },
    setBasis(basis: ReportBasis): void {
      patchState(store, { basis });
    }
  })),
  withHooks({
    onInit: (store) => store.load(store.query)
  })
);
