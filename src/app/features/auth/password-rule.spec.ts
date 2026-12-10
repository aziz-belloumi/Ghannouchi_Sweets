import { FormControl } from '@angular/forms';
import { lettersAndDigits } from './auth.component';

describe('lettersAndDigits', () => {
  const check = (value: string) => lettersAndDigits(new FormControl(value, { nonNullable: true }));

  it('needs at least one letter and one digit', () => {
    expect(check('baklava2026')).toBeNull();
    expect(check('Ma3moul!')).toBeNull();
    expect(check('baklavaaa')).toEqual({ passwordStrength: true });
    expect(check('12345678')).toEqual({ passwordStrength: true });
  });

  it('accepts accented and Arabic letters', () => {
    expect(check('pâtisserie1')).toBeNull();
    expect(check('بقلاوة2026')).toBeNull();
  });

  it('leaves empty values to the required rule', () => {
    expect(check('')).toBeNull();
  });
});
