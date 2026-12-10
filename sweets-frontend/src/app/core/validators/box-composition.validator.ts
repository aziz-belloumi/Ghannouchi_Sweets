import { Language } from '../i18n/translations';

export enum CompositionError {
  None = 'None',
  TooFewSweets = 'TooFewSweets',
  TooManySweets = 'TooManySweets',
  DuplicateSweet = 'DuplicateSweet',
  UnevenSplit = 'UnevenSplit',
  QuantityMismatch = 'QuantityMismatch',
  InvalidCapacity = 'InvalidCapacity'
}

export interface ValidationResult {
  isSuccess: boolean;
  errorCode: CompositionError;
  errorMessage: string | null;
}

export interface BoxCompositionItem {
  sweetId: string;
  quantity: number;
}

export interface BoxComposition {
  capacity: number;
  items: BoxCompositionItem[];
}

export interface SplitPreset {
  label: string;
  sweetCount: number;
  quantities: number[];
}

export class BoxCompositionValidator {
  static readonly MAX_DISTINCT_SWEETS = 3;

  static validate(
    composition: BoxComposition,
    lang: Language = 'en'
  ): ValidationResult {
    const { capacity, items } = composition;

    // 1. Capacity must be positive
    if (capacity <= 0) {
      return this.failure(
        CompositionError.InvalidCapacity,
        lang === 'fr'
          ? 'La capacité du coffret doit être supérieure à zéro.'
          : 'Box capacity must be greater than zero.'
      );
    }

    // 2. Must have at least one sweet type
    if (!items || items.length === 0) {
      return this.failure(
        CompositionError.TooFewSweets,
        lang === 'fr'
          ? 'Le coffret doit contenir au moins une douceur.'
          : 'Box must contain at least one sweet.'
      );
    }

    // 3. Must not exceed maximum distinct sweets
    if (items.length > this.MAX_DISTINCT_SWEETS) {
      return this.failure(
        CompositionError.TooManySweets,
        lang === 'fr'
          ? `Le coffret ne peut pas contenir plus de ${this.MAX_DISTINCT_SWEETS} douceurs distinctes.`
          : `Box cannot contain more than ${this.MAX_DISTINCT_SWEETS} distinct sweets.`
      );
    }

    // 4. No duplicate sweet types
    const distinctIds = new Set(items.map((i) => i.sweetId)).size;
    if (distinctIds !== items.length) {
      return this.failure(
        CompositionError.DuplicateSweet,
        lang === 'fr'
          ? 'La même douceur ne peut pas apparaître deux fois dans un coffret.'
          : 'The same sweet cannot appear twice in a box.'
      );
    }

    // 5. Total quantity must match box capacity
    const totalQuantity = items.reduce((sum, item) => sum + item.quantity, 0);
    if (totalQuantity !== capacity) {
      return this.failure(
        CompositionError.QuantityMismatch,
        lang === 'fr'
          ? `Le total des pièces (${totalQuantity}) doit être égal à la capacité du coffret (${capacity}).`
          : `Total pieces (${totalQuantity}) must equal box capacity (${capacity}).`
      );
    }

    // 6. Quantities must match an allowed pattern: e.g. [30], [15/15], [10/20], [20/10], [10/10/10]
    const quantities = items.map((i) => i.quantity).sort((a, b) => a - b);
    if (!this.isAllowedPattern(capacity, quantities)) {
      return this.failure(
        CompositionError.UnevenSplit,
        this.buildPatternMessage(capacity, lang)
      );
    }

    return {
      isSuccess: true,
      errorCode: CompositionError.None,
      errorMessage: null
    };
  }

  static isAllowedPattern(capacity: number, sortedQuantities: number[]): boolean {
    if (sortedQuantities.length === 1) {
      return sortedQuantities[0] === capacity;
    }

    if (sortedQuantities.length === 2) {
      const half = Math.floor(capacity / 2);
      const lower = Math.floor(capacity / 3);
      const higher = capacity - lower;

      return (
        (sortedQuantities[0] === half && sortedQuantities[1] === half) ||
        (sortedQuantities[0] === lower && sortedQuantities[1] === higher)
      );
    }

    if (sortedQuantities.length === 3) {
      if (capacity % 3 !== 0) {
        return false;
      }
      const third = capacity / 3;
      return sortedQuantities.every((q) => q === third);
    }

    return false;
  }

  static getAllowedSplitPresets(capacity: number): SplitPreset[] {
    if (capacity <= 0) {
      return [];
    }

    const presets: SplitPreset[] = [
      { label: `${capacity}`, sweetCount: 1, quantities: [capacity] }
    ];

    const half = Math.floor(capacity / 2);
    if (half * 2 === capacity) {
      presets.push({ label: `${half} / ${half}`, sweetCount: 2, quantities: [half, half] });
    }

    const lower = Math.floor(capacity / 3);
    const higher = capacity - lower;
    if (lower > 0 && lower !== half) {
      presets.push({
        label: `${lower} / ${higher}`,
        sweetCount: 2,
        quantities: [lower, higher]
      });
    }

    if (capacity % 3 === 0) {
      const third = capacity / 3;
      presets.push({
        label: `${third} / ${third} / ${third}`,
        sweetCount: 3,
        quantities: [third, third, third]
      });
    }

    return presets;
  }

  private static buildPatternMessage(capacity: number, lang: Language): string {
    const third = Math.floor(capacity / 3);
    const twoThirds = capacity - third;
    const half = Math.floor(capacity / 2);

    if (lang === 'fr') {
      return (
        `Répartition invalide pour une capacité de ${capacity}. ` +
        `Autorisées : [${capacity}], [${half}/${half}], ` +
        `[${third}/${twoThirds}], [${twoThirds}/${third}], ` +
        `[${third}/${third}/${third}].`
      );
    }

    return (
      `Invalid split for capacity ${capacity}. ` +
      `Allowed: [${capacity}], [${half}/${half}], ` +
      `[${third}/${twoThirds}], [${twoThirds}/${third}], ` +
      `[${third}/${third}/${third}].`
    );
  }

  private static failure(
    errorCode: CompositionError,
    errorMessage: string
  ): ValidationResult {
    return {
      isSuccess: false,
      errorCode,
      errorMessage
    };
  }
}
