import { CommonModule } from '@angular/common';
import {
  CdkDragDrop,
  DragDropModule
} from '@angular/cdk/drag-drop';
import { HttpErrorResponse } from '@angular/common/http';
import { Component, OnInit, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import {
  animate,
  keyframes,
  state,
  style,
  transition,
  trigger
} from '@angular/animations';
import { MatIconModule } from '@angular/material/icon';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { MatSnackBar, MatSnackBarModule } from '@angular/material/snack-bar';
import { MatTooltipModule } from '@angular/material/tooltip';
import { forkJoin } from 'rxjs';
import {
  BoxDto,
  CategoryDto,
  OrderResponse,
  SweetDto
} from '../../core/models/catalog.models';
import { CatalogService } from '../../core/services/catalog.service';
import { I18nService } from '../../core/services/i18n.service';
import {
  BoxCompositionValidator,
  CompositionError,
  SplitPreset
} from '../../core/validators/box-composition.validator';
import { SiteFooterComponent } from '../../shared/components/site-footer.component';
import { SiteHeaderComponent } from '../../shared/components/site-header.component';
import { SweetVisualComponent } from '../../shared/components/sweet-visual.component';

export interface BoxTrayItem {
  sweet: SweetDto;
  quantity: number;
  bounceTick: number;
}

export type CoffretThemeId = 'ivory' | 'ebony' | 'pistachio';

export interface CoffretTheme {
  id: CoffretThemeId;
  labelKey: string;
  swatch: string;
}

const COFFRET_THEMES: CoffretTheme[] = [
  { id: 'ivory', labelKey: 'builder.finishIvory', swatch: 'linear-gradient(135deg, #F6F0E7 50%, #DCC8A4 50%)' },
  { id: 'ebony', labelKey: 'builder.finishEbony', swatch: 'linear-gradient(135deg, #231E1C 50%, #B08D57 50%)' },
  { id: 'pistachio', labelKey: 'builder.finishPistachio', swatch: 'linear-gradient(135deg, #8A9A78 50%, #EAE1D4 50%)' }
];

const FALLBACK_BOX: BoxDto = {
  id: '',
  nameAr: 'علبة ملكية 30 قطعة',
  nameFr: 'Coffret Royal (30 pcs)',
  capacity: 30,
  fixedPrice: null
};

@Component({
  selector: 'app-box-builder',
  standalone: true,
  imports: [
    CommonModule,
    FormsModule,
    DragDropModule,
    MatIconModule,
    MatProgressSpinnerModule,
    MatSnackBarModule,
    MatTooltipModule,
    SweetVisualComponent,
    SiteHeaderComponent,
    SiteFooterComponent
  ],
  templateUrl: './box-builder.component.html',
  styleUrl: './box-builder.component.scss',
  animations: [
    trigger('lidMotion', [
      state(
        'open',
        style({
          transform: 'perspective(1200px) rotateX(78deg) translateY(-70%) scale(0.94)',
          opacity: 0
        })
      ),
      state(
        'closed',
        style({
          transform: 'perspective(1100px) rotateX(0deg) translateY(0) scale(1)',
          opacity: 1
        })
      ),
      transition('open <=> closed', [
        animate('620ms cubic-bezier(0.22, 1, 0.36, 1)')
      ])
    ]),
    trigger('sweetBounce', [
      transition(':enter', [
        animate(
          '480ms cubic-bezier(0.34, 1.56, 0.64, 1)',
          keyframes([
            style({ transform: 'translateY(-28px) scale(0.65)', opacity: 0, offset: 0 }),
            style({ transform: 'translateY(5px) scale(1.08)', opacity: 1, offset: 0.65 }),
            style({ transform: 'translateY(-3px) scale(0.98)', opacity: 1, offset: 0.84 }),
            style({ transform: 'translateY(0) scale(1)', opacity: 1, offset: 1 })
          ])
        )
      ]),
      transition('* => *', [
        animate(
          '360ms cubic-bezier(0.34, 1.56, 0.64, 1)',
          keyframes([
            style({ transform: 'scale(1)', offset: 0 }),
            style({ transform: 'translateY(-8px) scale(1.09)', offset: 0.45 }),
            style({ transform: 'scale(1)', offset: 1 })
          ])
        )
      ])
    ]),
    trigger('bannerFade', [
      transition(':enter', [
        style({ opacity: 0, transform: 'translateY(8px)' }),
        animate('240ms ease-out', style({ opacity: 1, transform: 'translateY(0)' }))
      ])
    ])
  ]
})
export class BoxBuilderComponent implements OnInit {
  private readonly catalogService = inject(CatalogService);
  private readonly snackBar = inject(MatSnackBar);
  readonly i18n = inject(I18nService);

  
  // Catalog state
  readonly isLoading = signal(true);
  readonly loadErrorKey = signal<'offline' | 'generic' | null>(null);
  readonly categories = signal<CategoryDto[]>([]);
  readonly sweets = signal<SweetDto[]>([]);
  readonly boxes = signal<BoxDto[]>([]);

  // Filtering & interaction controls
  readonly selectedCategoryId = signal<string>('all');
  readonly searchQuery = signal<string>('');
  readonly addStep = signal<number>(5); // +1, +5, +10, +15

  // Active box & composition state
  readonly selectedBox = signal<BoxDto>(FALLBACK_BOX);
  readonly boxItems = signal<BoxTrayItem[]>([]);
  readonly lidOpen = signal<boolean>(true);
  readonly boxDropPulse = signal<number>(0);
  readonly coffretThemes = COFFRET_THEMES;
  readonly selectedCoffretTheme = signal<CoffretThemeId>('ivory');

  readonly steps = [
    { n: 1, key: 'builder.stepBox' },
    { n: 2, key: 'builder.stepSweets' },
    { n: 3, key: 'builder.stepOrder' }
  ];

  // Order checkout state
  readonly isCheckingOut = signal(false);
  readonly confirmedOrder = signal<OrderResponse | null>(null);

  readonly filteredSweets = computed(() => {
    const catId = this.selectedCategoryId();
    const q = this.searchQuery().trim().toLowerCase();

    return this.sweets().filter((sweet) => {
      const matchesCat = catId === 'all' || sweet.categoryId === catId;
      const matchesQuery =
        !q ||
        sweet.nameFr.toLowerCase().includes(q) ||
        sweet.nameAr.toLowerCase().includes(q);
      return matchesCat && matchesQuery;
    });
  });

  readonly capacity = computed(() => this.selectedBox().capacity || 30);

  readonly totalPieces = computed(() =>
    this.boxItems().reduce((sum, item) => sum + item.quantity, 0)
  );

  readonly remainingPieces = computed(() =>
    Math.max(0, this.capacity() - this.totalPieces())
  );

  readonly fillPercentage = computed(() =>
    Math.min(100, Math.round((this.totalPieces() / this.capacity()) * 100))
  );

  readonly estimatedPrice = computed(() => {
    const box = this.selectedBox();
    if (box.fixedPrice && box.fixedPrice > 0) {
      return box.fixedPrice;
    }
    return this.boxItems().reduce(
      (sum, item) => sum + item.sweet.pricePerPiece * item.quantity,
      0
    );
  });

  readonly validation = computed(() =>
    BoxCompositionValidator.validate(
      {
        capacity: this.capacity(),
        items: this.boxItems().map((item) => ({
          sweetId: item.sweet.id,
          quantity: item.quantity
        }))
      },
      this.i18n.lang()
    )
  );

  readonly allowedPresets = computed(() =>
    BoxCompositionValidator.getAllowedSplitPresets(this.capacity())
  );

  readonly canCheckout = computed(
    () =>
      this.validation().isSuccess &&
      Boolean(this.selectedBox().id) &&
      !this.isCheckingOut()
  );

  readonly guidanceMessage = computed(() => {
    const res = this.validation();
    if (res.isSuccess) {
      return this.i18n.t('builder.guidanceValid');
    }
    if (res.errorCode === CompositionError.TooFewSweets) {
      return this.i18n.t('builder.guidanceTooFew', {
        max: BoxCompositionValidator.MAX_DISTINCT_SWEETS,
        capacity: this.capacity()
      });
    }
    if (res.errorCode === CompositionError.QuantityMismatch) {
      const diff = this.capacity() - this.totalPieces();
      return diff > 0
        ? this.i18n.t('builder.guidanceAddMore', {
            diff,
            capacity: this.capacity()
          })
        : this.i18n.t('builder.guidanceRemoveExcess', {
            diff: Math.abs(diff),
            capacity: this.capacity()
          });
    }
    return res.errorMessage ?? this.i18n.t('builder.guidanceFallback');
  });

  /** 1 = choosing the box, 2 = filling it, 3 = ready to order, 4 = ordered. */
  readonly currentStep = computed(() => {
    if (this.confirmedOrder()) {
      return 4;
    }
    if (this.validation().isSuccess) {
      return 3;
    }
    return this.boxItems().length > 0 ? 2 : 1;
  });

  ngOnInit(): void {
    this.loadCatalog();
  }

  loadCatalog(): void {
    this.isLoading.set(true);
    this.loadErrorKey.set(null);

    forkJoin({
      categories: this.catalogService.getCategories(),
      sweets: this.catalogService.getSweets(),
      boxes: this.catalogService.getBoxes()
    }).subscribe({
      next: ({ categories, sweets, boxes }) => {
        this.categories.set(categories);
        this.sweets.set(sweets);
        this.boxes.set(boxes);
        if (boxes.length > 0) {
          this.selectedBox.set(boxes[0]);
        }
        this.isLoading.set(false);
      },
      error: (err: unknown) => {
        this.isLoading.set(false);
        if (
          err instanceof HttpErrorResponse &&
          (err.status === 0 || err.status === 502 || err.status === 504)
        ) {
          this.loadErrorKey.set('offline');
        } else {
          this.loadErrorKey.set('generic');
        }
      }
    });
  }

  selectBox(box: BoxDto): void {
    this.selectedBox.set(box);
    this.confirmedOrder.set(null);
    this.lidOpen.set(true);
  }

  setAddStep(step: number): void {
    this.addStep.set(step);
  }

  toggleLid(): void {
    this.lidOpen.update((open) => !open);
  }

  setCoffretTheme(themeId: CoffretThemeId): void {
    this.selectedCoffretTheme.set(themeId);
  }

  onSweetDropped(event: CdkDragDrop<BoxTrayItem[], SweetDto[], SweetDto>): void {
    const sweet = event.item.data;
    if (sweet) {
      this.addSweet(sweet);
    }
  }

  addSweet(sweet: SweetDto, customAmount?: number): void {
    if (!this.lidOpen()) {
      this.lidOpen.set(true);
    }
    this.confirmedOrder.set(null);

    const remaining = this.remainingPieces();
    const current = this.boxItems();
    const existingIndex = current.findIndex((i) => i.sweet.id === sweet.id);

    if (existingIndex === -1 && current.length >= BoxCompositionValidator.MAX_DISTINCT_SWEETS) {
      this.snackBar.open(
        this.i18n.t('builder.snackMaxVarieties', {
          max: BoxCompositionValidator.MAX_DISTINCT_SWEETS
        }),
        this.i18n.t('builder.snackGotIt'),
        { duration: 3000 }
      );
      return;
    }

    if (remaining <= 0) {
      this.snackBar.open(
        this.i18n.t('builder.snackBoxFull', { capacity: this.capacity() }),
        this.i18n.t('builder.snackOk'),
        { duration: 2500 }
      );
      return;
    }

    const desired = customAmount ?? this.addStep();
    const delta = Math.min(desired, remaining);

    if (existingIndex >= 0) {
      const updated = current.map((item, idx) =>
        idx === existingIndex
          ? {
              ...item,
              quantity: item.quantity + delta,
              bounceTick: item.bounceTick + 1
            }
          : item
      );
      this.boxItems.set(updated);
    } else {
      this.boxItems.set([
        ...current,
        { sweet, quantity: delta, bounceTick: 1 }
      ]);
    }

    this.boxDropPulse.update((n) => n + 1);
  }

  adjustQuantity(sweetId: string, delta: number): void {
    const current = this.boxItems();
    const target = current.find((i) => i.sweet.id === sweetId);
    if (!target) {
      return;
    }

    if (delta > 0) {
      const allowedDelta = Math.min(delta, this.remainingPieces());
      if (allowedDelta <= 0) {
        return;
      }
      this.boxItems.set(
        current.map((item) =>
          item.sweet.id === sweetId
            ? {
                ...item,
                quantity: item.quantity + allowedDelta,
                bounceTick: item.bounceTick + 1
              }
            : item
        )
      );
    } else {
      const nextQty = target.quantity + delta;
      if (nextQty <= 0) {
        this.removeSweet(sweetId);
      } else {
        this.boxItems.set(
          current.map((item) =>
            item.sweet.id === sweetId
              ? { ...item, quantity: nextQty, bounceTick: item.bounceTick + 1 }
              : item
          )
        );
      }
    }
  }

  removeSweet(sweetId: string): void {
    this.boxItems.update((items) => items.filter((i) => i.sweet.id !== sweetId));
  }

  clearBox(): void {
    this.boxItems.set([]);
    this.confirmedOrder.set(null);
    this.lidOpen.set(true);
  }

  applyPreset(preset: SplitPreset): void {
    const items = this.boxItems();
    if (items.length === 0) {
      this.snackBar.open(
        this.i18n.t('builder.snackNeedSweets', {
          count: preset.sweetCount,
          label: preset.label
        }),
        this.i18n.t('builder.snackOk'),
        { duration: 2800 }
      );
      return;
    }

    if (items.length !== preset.sweetCount) {
      this.snackBar.open(
        this.i18n.t('builder.snackCountMismatch', {
          label: preset.label,
          count: preset.sweetCount,
          current: items.length
        }),
        this.i18n.t('builder.snackOk'),
        { duration: 3200 }
      );
      return;
    }

    if (!this.lidOpen()) {
      this.lidOpen.set(true);
    }

    this.boxItems.set(
      items.map((item, idx) => ({
        ...item,
        quantity: preset.quantities[idx],
        bounceTick: item.bounceTick + 1
      }))
    );
    this.boxDropPulse.update((n) => n + 1);
  }

  isPresetMatched(preset: SplitPreset): boolean {
    const items = this.boxItems();
    if (items.length !== preset.sweetCount || !this.validation().isSuccess) {
      return false;
    }
    const sortedItems = items.map((i) => i.quantity).sort((a, b) => a - b);
    const sortedPreset = [...preset.quantities].sort((a, b) => a - b);
    return sortedItems.every((val, idx) => val === sortedPreset[idx]);
  }

  getQuantityInBox(sweetId: string): number {
    return this.boxItems().find((i) => i.sweet.id === sweetId)?.quantity ?? 0;
  }

  getPieceIndices(quantity: number): number[] {
    const capped = Math.min(quantity, 30);
    return Array.from({ length: capped }, (_, i) => i);
  }

  checkout(): void {
    if (!this.validation().isSuccess) {
      return;
    }

    const box = this.selectedBox();
    if (!box.id) {
      this.snackBar.open(
        this.i18n.t('builder.snackNoBoxId'),
        this.i18n.t('builder.snackDismiss'),
        { duration: 4000 }
      );
      return;
    }

    this.isCheckingOut.set(true);

    this.catalogService
      .createCustomBoxOrder({
        boxId: box.id,
        boxCapacity: box.capacity,
        items: this.boxItems().map((item) => ({
          sweetId: item.sweet.id,
          quantity: item.quantity
        }))
      })
      .subscribe({
        next: (response) => {
          this.isCheckingOut.set(false);
          this.lidOpen.set(false);
          this.confirmedOrder.set(response);
          this.snackBar.open(
            response.message,
            this.i18n.t('builder.snackWonderful'),
            { duration: 4000 }
          );
        },
        error: (err: unknown) => {
          this.isCheckingOut.set(false);
          let message = this.i18n.t('builder.snackOrderError');
          if (err instanceof HttpErrorResponse) {
            if (err.error?.error) {
              message = this.i18n.t('builder.snackValidationErr', {
                error: err.error.error
              });
            } else if (typeof err.error === 'string' && err.error) {
              message = err.error;
            }
          }
          this.snackBar.open(message, this.i18n.t('builder.snackClose'), {
            duration: 4000
          });
        }
      });
  }

  startNewBox(): void {
    this.clearBox();
  }

}
