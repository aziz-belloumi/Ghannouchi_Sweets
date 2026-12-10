import { TestBed } from '@angular/core/testing';
import { of, throwError } from 'rxjs';
import { HttpErrorResponse } from '@angular/common/http';
import { OrderDetail, OrderSummary, PagedResult } from '../../../core/models/api.models';
import { NotifyService } from '../../../core/notifications/notify.service';
import { OrdersApi, OrdersQuery } from './orders.api';
import { OrdersStore } from './orders.store';

const summary = (id: string, status: OrderSummary['status'] = 'Pending'): OrderSummary => ({
  id,
  reference: `MG-${id}`,
  createdAt: '2026-12-08T10:00:00Z',
  status,
  totalPrice: 50,
  customerName: 'Amira',
  customerEmail: 'amira@example.com',
  boxNameFr: 'Coffret Royal',
  pieceCount: 30,
  method: 'Pickup',
  requestedDate: '2026-12-12',
  slot: 'Morning'
});

const detail = (id: string, status: OrderDetail['status']): OrderDetail => ({
  ...summary(id, status),
  updatedAt: null,
  allowedTransitions: [],
  customerId: 'c1',
  boxId: 'b1',
  boxCapacity: 30,
  items: [],
  phone: '+21698765432',
  address: null,
  city: null,
  finish: 'Ivory',
  giftMessage: null,
  notes: null,
  history: []
});

describe('OrdersStore', () => {
  let api: {
    list: ReturnType<typeof vi.fn>;
    get: ReturnType<typeof vi.fn>;
    changeStatus: ReturnType<typeof vi.fn>;
  };
  let notify: { success: ReturnType<typeof vi.fn>; error: ReturnType<typeof vi.fn> };

  const page = (items: OrderSummary[]): PagedResult<OrderSummary> => ({
    items,
    total: 40,
    page: 1,
    pageSize: 15
  });

  function createStore() {
    TestBed.configureTestingModule({
      providers: [OrdersStore, { provide: OrdersApi, useValue: api }, { provide: NotifyService, useValue: notify }]
    });
    const store = TestBed.inject(OrdersStore);
    TestBed.tick();
    return store;
  }

  beforeEach(() => {
    api = {
      list: vi.fn(() => of(page([summary('a'), summary('b')]))),
      get: vi.fn((id: string) => of(detail(id, 'Pending'))),
      changeStatus: vi.fn((id: string, status: OrderDetail['status']) => of(detail(id, status)))
    };
    notify = { success: vi.fn(), error: vi.fn() };
  });

  it('loads the first page on init', () => {
    const store = createStore();

    expect(api.list).toHaveBeenCalledTimes(1);
    expect(store.items().length).toBe(2);
    expect(store.pageCount()).toBe(3);
    expect(store.rangeStart()).toBe(1);
    expect(store.rangeEnd()).toBe(15);
  });

  it('reloads from page 1 when the status filter changes', () => {
    const store = createStore();
    store.goToPage(2);
    TestBed.tick();

    store.setStatusFilter('Ready');
    TestBed.tick();

    const lastQuery = api.list.mock.calls.at(-1)![0] as OrdersQuery;
    expect(lastQuery).toMatchObject({ status: 'Ready', page: 1 });
    expect(store.isFiltered()).toBe(true);
  });

  it('updates the open order and its row after a status change', () => {
    const store = createStore();
    store.openOrder('a');

    store.changeStatus({ id: 'a', status: 'Confirmed' });

    expect(store.detail()?.status).toBe('Confirmed');
    expect(store.items().find((o) => o.id === 'a')?.status).toBe('Confirmed');
    expect(store.updatingStatus()).toBeNull();
    expect(notify.success).toHaveBeenCalled();
  });

  it('keeps the old status and reports the error when the API refuses', () => {
    api.changeStatus.mockReturnValue(
      throwError(() => new HttpErrorResponse({ status: 409, error: { error: 'An order cannot move from Pending to Delivered.' } }))
    );
    const store = createStore();
    store.openOrder('a');

    store.changeStatus({ id: 'a', status: 'Delivered' });

    expect(store.detail()?.status).toBe('Pending');
    expect(notify.error).toHaveBeenCalledWith('An order cannot move from Pending to Delivered.');
  });

  it('surfaces a load failure as an error state', () => {
    api.list.mockReturnValue(throwError(() => new HttpErrorResponse({ status: 0 })));
    const store = createStore();

    expect(store.error()).toContain('Cannot reach the API');
    expect(store.isPending()).toBe(false);
  });
});
