import { describe, expect, it } from 'vitest';
import {
  BoxCompositionValidator,
  CompositionError
} from './box-composition.validator';

describe('BoxCompositionValidator', () => {
  it('accepts a full box with one sweet', () => {
    const result = BoxCompositionValidator.validate({
      capacity: 30,
      items: [{ sweetId: 'a', quantity: 30 }]
    });
    expect(result.isSuccess).toBe(true);
  });

  it('accepts 15/15 split', () => {
    const result = BoxCompositionValidator.validate({
      capacity: 30,
      items: [
        { sweetId: 'a', quantity: 15 },
        { sweetId: 'b', quantity: 15 }
      ]
    });
    expect(result.isSuccess).toBe(true);
  });

  it('accepts 10/20 and 20/10 splits', () => {
    expect(
      BoxCompositionValidator.validate({
        capacity: 30,
        items: [
          { sweetId: 'a', quantity: 10 },
          { sweetId: 'b', quantity: 20 }
        ]
      }).isSuccess
    ).toBe(true);

    expect(
      BoxCompositionValidator.validate({
        capacity: 30,
        items: [
          { sweetId: 'a', quantity: 20 },
          { sweetId: 'b', quantity: 10 }
        ]
      }).isSuccess
    ).toBe(true);
  });

  it('accepts 10/10/10 trio split', () => {
    const result = BoxCompositionValidator.validate({
      capacity: 30,
      items: [
        { sweetId: 'a', quantity: 10 },
        { sweetId: 'b', quantity: 10 },
        { sweetId: 'c', quantity: 10 }
      ]
    });
    expect(result.isSuccess).toBe(true);
  });

  it('rejects empty box', () => {
    const result = BoxCompositionValidator.validate({
      capacity: 30,
      items: []
    });
    expect(result.isSuccess).toBe(false);
    expect(result.errorCode).toBe(CompositionError.TooFewSweets);
  });

  it('rejects more than 3 distinct sweets', () => {
    const result = BoxCompositionValidator.validate({
      capacity: 30,
      items: [
        { sweetId: 'a', quantity: 8 },
        { sweetId: 'b', quantity: 8 },
        { sweetId: 'c', quantity: 7 },
        { sweetId: 'd', quantity: 7 }
      ]
    });
    expect(result.isSuccess).toBe(false);
    expect(result.errorCode).toBe(CompositionError.TooManySweets);
  });

  it('rejects duplicate sweets', () => {
    const result = BoxCompositionValidator.validate({
      capacity: 30,
      items: [
        { sweetId: 'a', quantity: 15 },
        { sweetId: 'a', quantity: 15 }
      ]
    });
    expect(result.isSuccess).toBe(false);
    expect(result.errorCode).toBe(CompositionError.DuplicateSweet);
  });

  it('rejects wrong total quantity', () => {
    const result = BoxCompositionValidator.validate({
      capacity: 30,
      items: [
        { sweetId: 'a', quantity: 15 },
        { sweetId: 'b', quantity: 10 }
      ]
    });
    expect(result.isSuccess).toBe(false);
    expect(result.errorCode).toBe(CompositionError.QuantityMismatch);
  });

  it('rejects uneven 25/5 split', () => {
    const result = BoxCompositionValidator.validate({
      capacity: 30,
      items: [
        { sweetId: 'a', quantity: 25 },
        { sweetId: 'b', quantity: 5 }
      ]
    });
    expect(result.isSuccess).toBe(false);
    expect(result.errorCode).toBe(CompositionError.UnevenSplit);
  });

  it('returns French validation messages when lang is fr', () => {
    const result = BoxCompositionValidator.validate(
      { capacity: 30, items: [] },
      'fr'
    );
    expect(result.isSuccess).toBe(false);
    expect(result.errorMessage).toContain('au moins une douceur');
  });
});
