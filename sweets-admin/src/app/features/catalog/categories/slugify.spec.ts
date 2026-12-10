import { SLUG_PATTERN, slugify } from './slugify';

describe('slugify', () => {
  it('strips accents and spaces', () => {
    expect(slugify('Pâtisserie Sèche')).toBe('patisserie-seche');
  });

  it('collapses punctuation and trims dashes', () => {
    expect(slugify('  Kaak & Ghraïba !! ')).toBe('kaak-ghraiba');
  });

  it('always produces a slug the API accepts', () => {
    for (const name of ['Baklawa', 'Makroudh de Kairouan', 'Mlabes 2026']) {
      expect(SLUG_PATTERN.test(slugify(name))).toBe(true);
    }
  });
});
