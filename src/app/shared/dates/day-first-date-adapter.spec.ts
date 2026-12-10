import { TestBed } from '@angular/core/testing';
import { DateAdapter } from '@angular/material/core';
import { provideDayFirstDates } from './day-first-date-adapter';

describe('DayFirstDateAdapter', () => {
  let adapter: DateAdapter<Date>;

  beforeEach(() => {
    TestBed.configureTestingModule({ providers: provideDayFirstDates() });
    adapter = TestBed.inject(DateAdapter);
  });

  it('reads typed dates day first', () => {
    expect(adapter.parse('01/12/2026', null)).toEqual(new Date(2026, 11, 1));
    expect(adapter.parse('8.12.26', null)).toEqual(new Date(2026, 11, 8));
  });

  it('rejects impossible dates', () => {
    expect(adapter.isValid(adapter.parse('31/02/2026', null)!)).toBe(false);
  });

  it('displays dates as dd/mm/yyyy', () => {
    expect(adapter.format(new Date(2026, 11, 1), { year: 'numeric', month: '2-digit', day: '2-digit' })).toBe('01/12/2026');
  });
});
