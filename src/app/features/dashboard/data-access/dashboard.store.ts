import { computed, inject } from '@angular/core';
import { patchState, signalStore, withComputed, withHooks, withMethods, withState } from '@ngrx/signals';
import { rxMethod } from '@ngrx/signals/rxjs-interop';
import { EMPTY, catchError, pipe, switchMap, tap } from 'rxjs';
import { extractApiError } from '../../../core/http/api-error';
import { Dashboard } from '../../../core/models/api.models';
import {
  setError,
  setFulfilled,
  setPending,
  withRequestStatus
} from '../../../core/state/with-request-status';
import { DashboardApi } from './dashboard.api';

/** Dashboard figures. Provided by the dashboard page, so each visit shows fresh numbers. */
export const DashboardStore = signalStore(
  withState<{ data: Dashboard | null }>({ data: null }),
  withRequestStatus(),
  withComputed(({ data }) => ({
    /** Daily revenue in the chart's series shape. */
    revenueSeries: computed(() =>
      (data()?.revenueLast14Days ?? []).map((d) => ({ start: d.date, end: d.date, revenue: d.revenue, orders: d.orders }))
    ),
    revenue14Days: computed(() =>
      (data()?.revenueLast14Days ?? []).reduce((sum, day) => sum + day.revenue, 0)
    ),
    /** Status rows, largest first, without empty statuses. */
    statuses: computed(() =>
      [...(data()?.statusBreakdown ?? [])].filter((s) => s.count > 0).sort((a, b) => b.count - a.count)
    ),
    maxStatusCount: computed(() => Math.max(1, ...(data()?.statusBreakdown ?? []).map((s) => s.count))),
    maxSweetQuantity: computed(() => Math.max(1, ...(data()?.topSweets ?? []).map((s) => s.quantity)))
  })),
  withMethods((store, api = inject(DashboardApi)) => ({
    load: rxMethod<void>(
      pipe(
        tap(() => patchState(store, setPending())),
        switchMap(() =>
          api.get().pipe(
            tap((data) => patchState(store, { data }, setFulfilled())),
            catchError((err) => {
              patchState(store, setError(extractApiError(err)));
              return EMPTY;
            })
          )
        )
      )
    )
  })),
  withHooks({ onInit: (store) => store.load() })
);
