import { OrderSummary } from '../../../core/models/api.models';
import { ordersToCsv } from './orders-csv';

const order = (overrides: Partial<OrderSummary> = {}): OrderSummary => ({
  id: '1',
  reference: 'MG-0001',
  createdAt: new Date(2026, 11, 8, 17, 5).toISOString(),
  status: 'Delivered',
  totalPrice: 75,
  customerName: 'Amira Ben Salah',
  customerEmail: 'amira@example.com',
  boxNameFr: 'Coffret Royal',
  pieceCount: 30,
  ...overrides
});

describe('ordersToCsv', () => {
  it('starts with a BOM and a header row, separated by semicolons', () => {
    const [header] = ordersToCsv([]).slice(1).split('\r\n');
    expect(ordersToCsv([]).charCodeAt(0)).toBe(0xfeff);
    expect(header).toBe('Reference;Date;Time;Customer;Email;Box;Pieces;Status;Total (DT)');
  });

  it('writes local date and time and a decimal comma with millimes', () => {
    const row = ordersToCsv([order()]).split('\r\n')[1];
    expect(row).toBe('MG-0001;2026-12-08;17:05;Amira Ben Salah;amira@example.com;Coffret Royal;30;Delivered;75,000');
  });

  it('quotes cells with separators and neutralises formulas', () => {
    const row = ordersToCsv([order({ customerName: 'Ben; "Ali"', boxNameFr: '=HYPERLINK("x")' })]).split('\r\n')[1];
    expect(row).toContain(';"Ben; ""Ali""";');
    expect(row).toContain(`;"'=HYPERLINK(""x"")";`);
  });
});
