import { TestBed } from '@angular/core/testing';
import { I18nService } from './i18n.service';

describe('I18nService', () => {
  beforeEach(() => {
    localStorage.removeItem('gs_lang');
    TestBed.configureTestingModule({});
  });

  it('switches between English and French and interpolates parameters', () => {
    const service = TestBed.inject(I18nService);

    service.setLanguage('en');
    expect(service.lang()).toBe('en');
    expect(service.t('builder.piecesFilled', { total: 15, capacity: 30 })).toBe(
      '15/30 pieces filled'
    );

    service.setLanguage('fr');
    expect(service.lang()).toBe('fr');
    expect(service.t('builder.piecesFilled', { total: 15, capacity: 30 })).toBe(
      '15/30 pièces remplies'
    );
    expect(localStorage.getItem('gs_lang')).toBe('fr');
  });
});
