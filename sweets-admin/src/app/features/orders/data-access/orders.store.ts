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
import { OrderDetail, OrderStatus, OrderSummary } from '../../../core/models/api.models';
import { NotifyService } from '../../../core/notifications/notify.service';
import {
  setError,
  setFulfilled,
  setPending,
  withRequestStatus
} from '../../../core/state/with-request-status';
import { ORDER_STATUS_META } from '../../../shared/ui/order-status';
import { OrdersApi, OrdersQuery } from './orders.api';

interface OrdersState {
  query: OrdersQuery;
  items: OrderSummary[];
  total: number;
  /** Order open in the side panel. */
  selectedId: string | null;
  detail: OrderDetail | null;
  detailLoading: boolean;
  detailError: string | null;
  updatingStatus: OrderStatus | null;
}

const initialState: OrdersState = {
  query: { status: null, search: '', page: 1, pageSize: 15 },
  items: [],
  total: 0,
  selectedId: null,
  detail: null,
  detailLoading: false,
  detailError: null,
  updatingStatus: null
};

/**
 * Orders list + detail panel. Provided on the `/orders` route, so the filters
 * survive navigating away and back but are reset when the user signs out.
 * The list reloads automatically whenever `query` changes.
 */
export const OrdersStore = signalStore(
  withState(initialState),
  withRequestStatus(),
  withComputed(({ query, total }) => ({
    pageCount: computed(() => Math.max(1, Math.ceil(total() / query().pageSize))),
    rangeStart: computed(() => (total() === 0 ? 0 : (query().page - 1) * query().pageSize + 1)),
    rangeEnd: computed(() => Math.min(total(), query().page * query().pageSize)),
    isFiltered: computed(() => Boolean(query().status || query().search.trim()))
  })),
  withMethods((store, api = inject(OrdersApi), notify = inject(NotifyService)) => {
    const updateQuery = (changes: Partial<OrdersQuery>) =>
      patchState(store, (state) => ({ query: { ...state.query, ...changes } }));

    const loadOrders = rxMethod<OrdersQuery>(
      pipe(
        tap(() => patchState(store, setPending())),
        switchMap((query) =>
          api.list(query).pipe(
            tap((result) =>
              patchState(store, { items: result.items, total: result.total }, setFulfilled())
            ),
            catchError((err) => {
              patchState(store, setError(extractApiError(err)));
              return EMPTY;
            })
          )
        )
      )
    );

    const openOrder = rxMethod<string>(
      pipe(
        tap((id) =>
          patchState(store, { selectedId: id, detail: null, detailLoading: true, detailError: null })
        ),
        switchMap((id) =>
          api.get(id).pipe(
            tap((detail) => patchState(store, { detail, detailLoading: false })),
            catchError((err) => {
              patchState(store, { detailLoading: false, detailError: extractApiError(err) });
              return EMPTY;
            })
          )
        )
      )
    );

    const changeStatus = rxMethod<{ id: string; status: OrderStatus }>(
      pipe(
        tap(({ status }) => patchState(store, { updatingStatus: status })),
        switchMap(({ id, status }) =>
          api.changeStatus(id, status).pipe(
            tap((detail) => {
              patchState(store, (state) => ({
                updatingStatus: null,
                detail: state.selectedId === detail.id ? detail : state.detail,
                items: state.items.map((o) => (o.id === detail.id ? { ...o, status: detail.status } : o))
              }));
              notify.success(`${detail.reference} is now ${ORDER_STATUS_META[detail.status].label.toLowerCase()}.`);
            }),
            catchError((err) => {
              patchState(store, { updatingStatus: null });
              notify.error(extractApiError(err));
              return EMPTY;
            })
          )
        )
      )
    );

    return {
      loadOrders,
      openOrder,
      changeStatus,
      setStatusFilter: (status: OrderStatus | null) => updateQuery({ status, page: 1 }),
      setSearch: (search: string) => updateQuery({ search, page: 1 }),
      goToPage: (page: number) =>
        updateQuery({ page: Math.min(Math.max(1, page), store.pageCount()) }),
      reload: () => loadOrders(store.query()),
      closeOrder: () => patchState(store, { selectedId: null, detail: null, detailError: null })
    };
  }),
  withHooks({
    onInit(store) {
      // Passing the signal makes the list follow every filter/page change.
      store.loadOrders(store.query);
    }
  })
);
