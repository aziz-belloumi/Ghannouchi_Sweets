import { DecimalPipe } from '@angular/common';
import { Component, DestroyRef, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed, toSignal } from '@angular/core/rxjs-interop';
import { AbstractControl, FormBuilder, ReactiveFormsModule, ValidationErrors, Validators } from '@angular/forms';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { Router, RouterLink } from '@angular/router';
import { DeliverySlot, FulfillmentMethod } from '../../core/models/catalog.models';
import { CoffretDraftService } from '../../core/services/coffret-draft.service';
import { I18nService } from '../../core/services/i18n.service';
import { OrdersService } from '../../core/services/orders.service';
import { apiErrorMessage } from '../../core/utils/api-error';
import { requestableRange } from '../../core/utils/shop-dates';
import { SiteFooterComponent } from '../../shared/components/site-footer.component';
import { SiteHeaderComponent } from '../../shared/components/site-header.component';
import { SweetVisualComponent } from '../../shared/components/sweet-visual.component';

export const GIFT_MAX = 250;
export const NOTES_MAX = 500;

/** 8 to 15 digits once spaces, dots, dashes and brackets are ignored (same rule as the API). */
export function phoneValidator(control: AbstractControl<string>): ValidationErrors | null {
  const value = (control.value ?? '').trim();
  if (!value) {
    return null; // `required` reports it
  }
  const digits = value.replace(/\D/g, '').length;
  return digits >= 8 && digits <= 15 && /^\+?[\d\s.\-()]+$/.test(value) ? null : { phone: true };
}

/** A yyyy-mm-dd date between `min` and `max` (inclusive). */
export function dateInRange(min: string, max: string) {
  return (control: AbstractControl<string>): ValidationErrors | null => {
    const value = control.value;
    if (!value) {
      return null;
    }
    return value >= min && value <= max ? null : { dateRange: true };
  };
}

@Component({
  selector: 'app-checkout-page',
  imports: [
    DecimalPipe,
    ReactiveFormsModule,
    RouterLink,
    MatFormFieldModule,
    MatInputModule,
    MatIconModule,
    MatProgressSpinnerModule,
    SiteHeaderComponent,
    SiteFooterComponent,
    SweetVisualComponent
  ],
  templateUrl: './checkout.page.html',
  styleUrl: './checkout.page.scss'
})
export class CheckoutPage {
  private readonly fb = inject(FormBuilder);
  private readonly orders = inject(OrdersService);
  private readonly router = inject(Router);
  private readonly destroyRef = inject(DestroyRef);
  readonly drafts = inject(CoffretDraftService);
  readonly i18n = inject(I18nService);

  readonly range = requestableRange();
  readonly slots: DeliverySlot[] = ['Morning', 'Afternoon', 'Evening'];
  readonly giftMax = GIFT_MAX;
  readonly notesMax = NOTES_MAX;

  readonly form = this.fb.nonNullable.group({
    method: this.fb.nonNullable.control<FulfillmentMethod>('Pickup'),
    requestedDate: ['', [Validators.required, dateInRange(this.range.min, this.range.max)]],
    slot: this.fb.nonNullable.control<DeliverySlot>('Morning'),
    phone: ['', [Validators.required, phoneValidator]],
    address: ['', Validators.maxLength(200)],
    city: ['', Validators.maxLength(80)],
    giftMessage: ['', Validators.maxLength(GIFT_MAX)],
    notes: ['', Validators.maxLength(NOTES_MAX)]
  });

  private readonly method = toSignal(this.form.controls.method.valueChanges, {
    initialValue: this.form.controls.method.value
  });
  readonly isDelivery = computed(() => this.method() === 'Delivery');
  private readonly giftValue = toSignal(this.form.controls.giftMessage.valueChanges, { initialValue: '' });
  readonly giftLength = computed(() => this.giftValue().length);

  readonly pieceCount = computed(() =>
    (this.drafts.draft()?.items ?? []).reduce((sum, item) => sum + item.quantity, 0)
  );

  readonly isPlacing = signal(false);
  readonly errorMessage = signal<string | null>(null);

  constructor() {
    // The address is only asked for, and only required, for a delivery.
    this.form.controls.method.valueChanges.pipe(takeUntilDestroyed(this.destroyRef)).subscribe((method) => {
      const { address, city } = this.form.controls;
      if (method === 'Delivery') {
        address.setValidators([Validators.required, Validators.maxLength(200)]);
        city.setValidators([Validators.required, Validators.maxLength(80)]);
      } else {
        address.setValidators(Validators.maxLength(200));
        city.setValidators(Validators.maxLength(80));
      }
      address.updateValueAndValidity();
      city.updateValueAndValidity();
    });
  }

  setMethod(method: FulfillmentMethod): void {
    this.form.controls.method.setValue(method);
  }

  setSlot(slot: DeliverySlot): void {
    this.form.controls.slot.setValue(slot);
  }

  placeOrder(): void {
    const draft = this.drafts.draft();
    if (!draft || this.isPlacing()) {
      return;
    }
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      // Bring the first missing field into view; the summary column may be far from it.
      queueMicrotask(() =>
        document.querySelector<HTMLElement>('.checkout__form .ng-invalid:not(form)')?.focus()
      );
      return;
    }

    const value = this.form.getRawValue();
    const delivery = value.method === 'Delivery';
    this.isPlacing.set(true);
    this.errorMessage.set(null);

    this.orders
      .place({
        boxId: draft.box.id,
        boxCapacity: draft.box.capacity,
        items: draft.items.map((item) => ({ sweetId: item.sweet.id, quantity: item.quantity })),
        checkout: {
          method: value.method,
          requestedDate: value.requestedDate,
          slot: value.slot,
          phone: value.phone.trim(),
          address: delivery ? value.address.trim() || null : null,
          city: delivery ? value.city.trim() || null : null,
          finish: draft.finish,
          giftMessage: value.giftMessage.trim() || null,
          notes: value.notes.trim() || null
        }
      })
      .subscribe({
        next: (placed) => {
          this.drafts.clear();
          void this.router.navigate(['/orders', placed.orderId], { queryParams: { placed: 1 } });
        },
        error: (err: unknown) => {
          this.isPlacing.set(false);
          this.errorMessage.set(apiErrorMessage(err, this.i18n, 'checkout.genericError'));
        }
      });
  }
}
