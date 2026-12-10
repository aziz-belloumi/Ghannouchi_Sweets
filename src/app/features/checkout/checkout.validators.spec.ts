import { FormControl } from '@angular/forms';
import { safeReturnUrl } from '../../core/guards/auth.guard';
import { dateInRange, phoneValidator } from './checkout.page';

describe('checkout validators', () => {
  const phone = (value: string) => phoneValidator(new FormControl(value, { nonNullable: true }));

  it('accepts Tunisian and international phone formats', () => {
    expect(phone('98 765 432')).toBeNull();
    expect(phone('+216 (98) 765-432')).toBeNull();
    expect(phone('98.765.432')).toBeNull();
  });

  it('rejects short numbers and letters, leaving empty values to required', () => {
    expect(phone('1234567')).toEqual({ phone: true });
    expect(phone('98 765 43a')).toEqual({ phone: true });
    expect(phone('')).toBeNull();
  });

  it('keeps the requested date within the allowed range', () => {
    const validate = dateInRange('2026-12-11', '2027-02-08');
    const at = (value: string) => validate(new FormControl(value, { nonNullable: true }));
    expect(at('2026-12-11')).toBeNull();
    expect(at('2027-02-08')).toBeNull();
    expect(at('2026-12-10')).toEqual({ dateRange: true });
    expect(at('2027-02-09')).toEqual({ dateRange: true });
  });
});

describe('safeReturnUrl', () => {
  it('follows same-site paths only', () => {
    expect(safeReturnUrl('/checkout')).toBe('/checkout');
    expect(safeReturnUrl('/orders/42?placed=1')).toBe('/orders/42?placed=1');
    expect(safeReturnUrl('//evil.example')).toBe('/builder');
    expect(safeReturnUrl('https://evil.example')).toBe('/builder');
    expect(safeReturnUrl(null)).toBe('/builder');
  });
});
