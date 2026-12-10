import { HttpErrorResponse } from '@angular/common/http';
import { TestBed } from '@angular/core/testing';
import { of, throwError } from 'rxjs';
import { PeriodTotals, SalesReport } from '../../../core/models/api.models';
import { presetRange } from './report-period';
import { ReportsApi } from './reports.api';
import { ReportsStore } from './reports.store';

const totals = (revenue: number, orders: number): PeriodTotals => ({
  revenue,
  orders,
  averageOrderValue: orders ? revenue / orders : 0,
  pieces: orders * 30,
  customers: orders,
  cancelledOrders: 0,
  cancelledValue: 0
});

const report = (now: PeriodTotals, before: PeriodTotals): SalesReport => ({
  from: '2026-12-01',
  to: '2026-12-10',
  granularity: 'Day',
  basis: 'Booked',
  totals: now,
  previousFrom: '2026-11-21',
  previousTo: '2026-11-30',
  previousTotals: before,
  series: [],
  byStatus: [],
  byBox: [],
  topSweets: [],
  orders: [],
  ordersInPeriod: now.orders
});

describe('ReportsStore', () => {
  let sales: ReturnType<typeof vi.fn>;

  function createStore() {
    TestBed.configureTestingModule({ providers: [ReportsStore, { provide: ReportsApi, useValue: { sales } }] });
    const store = TestBed.inject(ReportsStore);
    TestBed.tick();
    return store;
  }

  beforeEach(() => {
    sales = vi.fn(() => of(report(totals(150, 3), totals(100, 2))));
  });

  it('loads the last 30 days by default and compares with the period before', () => {
    const store = createStore();

    expect(sales).toHaveBeenCalledWith(presetRange('last30'), 'Booked');
    expect(store.preset()).toBe('last30');
    expect(store.deltas()?.revenue).toBe(50);
    expect(store.deltas()?.orders).toBe(50);
  });

  it('reloads when the period or the basis changes', () => {
    const store = createStore();

    store.setPreset('lastMonth');
    TestBed.tick();
    store.setBasis('Delivered');
    TestBed.tick();

    expect(sales).toHaveBeenLastCalledWith(presetRange('lastMonth'), 'Delivered');
    expect(sales).toHaveBeenCalledTimes(3);
  });

  it('ignores an invalid custom range', () => {
    const store = createStore();
    const before = store.range();

    store.setRange({ from: '2026-12-10', to: '2026-12-01' });

    expect(store.range()).toEqual(before);
    expect(store.preset()).toBe('last30');
  });

  it('has no comparison when the previous period was empty', () => {
    sales.mockReturnValue(of(report(totals(80, 1), totals(0, 0))));
    const store = createStore();

    expect(store.deltas()?.revenue).toBeNull();
  });

  it('shows the API error', () => {
    sales.mockReturnValue(throwError(() => new HttpErrorResponse({ status: 400, error: { error: 'Choose a period of three years or less.' } })));
    const store = createStore();

    expect(store.error()).toBe('Choose a period of three years or less.');
  });
});
