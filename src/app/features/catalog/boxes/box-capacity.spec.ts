import { FormControl } from '@angular/forms';
import { multipleOfSix } from './box-form.dialog';

describe('multipleOfSix', () => {
  it('accepts sizes whose halves and thirds are whole', () => {
    for (const capacity of [6, 12, 24, 30, 36]) {
      expect(multipleOfSix(new FormControl(capacity))).toBeNull();
    }
  });

  it('refuses sizes that would split unevenly', () => {
    for (const capacity of [20, 25, 31, 7.5]) {
      expect(multipleOfSix(new FormControl(capacity))).toEqual({ multipleOfSix: true });
    }
  });
});
