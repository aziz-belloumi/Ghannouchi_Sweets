import { computed, inject } from '@angular/core';
import {
  patchState,
  signalStore,
  withComputed,
  withHooks,
  withMethods,
  withState
} from '@ngrx/signals';
import { rxMethod } from '@ngrx/signals/rxjs-interop';
import { EMPTY, catchError, pipe, switchMap, tap } from 'rxjs';
import { extractApiError } from '../../../core/http/api-error';
import { Customer } from '../../../core/models/api.models';
import {
  setError,
  setFulfilled,
  setPending,
  withRequestStatus
} from '../../../core/state/with-request-status';
import { CustomersApi } from './customers.api';

export type CustomerSort = 'spent' | 'orders' | 'recent' | 'name';

interface CustomersState {
  customers: Customer[];
  search: string;
  sort: CustomerSort;
}

const SORTERS: Record<CustomerSort, (a: Customer, b: Customer) => number> = {
  spent: (a, b) => b.totalSpent - a.totalSpent,
  orders: (a, b) => b.orderCount - a.orderCount,
  recent: (a, b) => (b.lastOrderAt ?? '').localeCompare(a.lastOrderAt ?? ''),
  name: (a, b) => a.fullName.localeCompare(b.fullName)
};

/** Customer directory. Provided by the customers page, so it reloads on each visit. */
export const CustomersStore = signalStore(
  withState<CustomersState>({ customers: [], search: '', sort: 'spent' }),
  withRequestStatus(),
  withComputed(({ customers, search, sort }) => ({
    visible: computed(() => {
      const term = search().trim().toLowerCase();
      return customers()
        .filter((c) => !term || `${c.fullName} ${c.email}`.toLowerCase().includes(term))
        .sort(SORTERS[sort()]);
    }),
    totals: computed(() => {
      const list = customers();
      const buyers = list.filter((c) => c.orderCount > 0);
      return {
        count: list.length,
        buyers: buyers.length,
        repeat: list.filter((c) => c.orderCount > 1).length,
        revenue: list.reduce((sum, c) => sum + c.totalSpent, 0)
      };
    })
  })),
  withMethods((store, api = inject(CustomersApi)) => ({
    load: rxMethod<void>(
      pipe(
        tap(() => patchState(store, setPending())),
        switchMap(() =>
          api.list().pipe(
            tap((customers) => patchState(store, { customers }, setFulfilled())),
            catchError((err) => {
              patchState(store, setError(extractApiError(err)));
              return EMPTY;
            })
          )
        )
      )
    ),
    setSearch: (search: string) => patchState(store, { search }),
    setSort: (sort: CustomerSort) => patchState(store, { sort })
  })),
  withHooks({ onInit: (store) => store.load() })
);
