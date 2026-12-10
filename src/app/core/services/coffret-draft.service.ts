import { Injectable, computed, signal } from '@angular/core';
import { BoxDto, BoxFinish, SweetDto } from '../models/catalog.models';

export interface DraftItem {
  sweet: SweetDto;
  quantity: number;
}

/** A composed coffret waiting to be ordered. */
export interface CoffretDraft {
  box: BoxDto;
  items: DraftItem[];
  finish: BoxFinish;
}

const STORAGE_KEY = 'gs_coffret_draft';

/**
 * Carries the coffret from the builder to checkout. Kept in sessionStorage so it survives
 * the sign-in detour and a page reload, and is gone once the tab is closed.
 */
@Injectable({ providedIn: 'root' })
export class CoffretDraftService {
  private readonly _draft = signal<CoffretDraft | null>(read());

  readonly draft = this._draft.asReadonly();
  readonly hasDraft = computed(() => (this._draft()?.items.length ?? 0) > 0);

  /** What the coffret costs: its fixed price, or the sum of its pieces. */
  readonly total = computed(() => {
    const draft = this._draft();
    return draft ? priceOf(draft.box, draft.items) : 0;
  });

  save(draft: CoffretDraft): void {
    this._draft.set(draft);
    try {
      sessionStorage.setItem(STORAGE_KEY, JSON.stringify(draft));
    } catch {
      // Private mode or full storage: the draft still lives for this page.
    }
  }

  clear(): void {
    this._draft.set(null);
    try {
      sessionStorage.removeItem(STORAGE_KEY);
    } catch {
      // ignore
    }
  }
}

export function priceOf(box: BoxDto, items: DraftItem[]): number {
  if (box.priceMode === 'Fixed' && box.fixedPrice && box.fixedPrice > 0) {
    return box.fixedPrice;
  }
  return items.reduce((sum, item) => sum + item.sweet.pricePerPiece * item.quantity, 0);
}

function read(): CoffretDraft | null {
  try {
    const raw = sessionStorage.getItem(STORAGE_KEY);
    if (!raw) {
      return null;
    }
    const draft = JSON.parse(raw) as CoffretDraft;
    return draft?.box?.id && Array.isArray(draft.items) ? draft : null;
  } catch {
    return null;
  }
}
