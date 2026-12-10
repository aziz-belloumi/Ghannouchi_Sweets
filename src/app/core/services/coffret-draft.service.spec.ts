import { TestBed } from '@angular/core/testing';
import { BoxDto, SweetDto } from '../models/catalog.models';
import { CoffretDraftService, priceOf } from './coffret-draft.service';

const sweet = (id: string, price: number): SweetDto => ({
  id,
  nameAr: '',
  nameFr: id,
  pricePerPiece: price,
  imageUrl: null,
  categoryId: 'c'
});

const box = (priceMode: BoxDto['priceMode'], fixedPrice: number | null): BoxDto => ({
  id: 'b1',
  nameAr: '',
  nameFr: 'Coffret',
  capacity: 30,
  fixedPrice,
  priceMode
});

describe('CoffretDraftService', () => {
  beforeEach(() => sessionStorage.clear());

  it('prices a fixed box at its fixed price', () => {
    expect(priceOf(box('Fixed', 90), [{ sweet: sweet('a', 2), quantity: 30 }])).toBe(90);
  });

  it('prices a per-piece box by its pieces, ignoring any leftover fixed price', () => {
    const items = [
      { sweet: sweet('a', 2), quantity: 20 },
      { sweet: sweet('b', 3.5), quantity: 10 }
    ];
    expect(priceOf(box('PerPiece', 90), items)).toBe(75);
  });

  it('keeps the draft across a reload of the service', () => {
    const service = TestBed.inject(CoffretDraftService);
    service.save({ box: box('Fixed', 90), items: [{ sweet: sweet('a', 2), quantity: 30 }], finish: 'Ebony' });

    TestBed.resetTestingModule();
    const reloaded = TestBed.inject(CoffretDraftService);
    expect(reloaded.draft()?.finish).toBe('Ebony');
    expect(reloaded.total()).toBe(90);

    reloaded.clear();
    expect(reloaded.hasDraft()).toBe(false);
    expect(sessionStorage.getItem('gs_coffret_draft')).toBeNull();
  });
});
