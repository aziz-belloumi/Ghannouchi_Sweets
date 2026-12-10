import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { takeUntilDestroyed, toSignal } from '@angular/core/rxjs-interop';
import { NonNullableFormBuilder, ReactiveFormsModule, Validators, AbstractControl, ValidationErrors } from '@angular/forms';
import { MAT_DIALOG_DATA, MatDialogModule, MatDialogRef } from '@angular/material/dialog';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { MatRadioModule } from '@angular/material/radio';
import { Box, BoxPriceMode } from '../../../core/models/api.models';
import { BoxesStore } from '../data-access/catalog.stores';

@Component({
  selector: 'adm-box-form-dialog',
  imports: [
    ReactiveFormsModule,
    MatDialogModule,
    MatFormFieldModule,
    MatInputModule,
    MatRadioModule,
    MatProgressSpinnerModule
  ],
  template: `
    <h2 mat-dialog-title>{{ box ? 'Edit coffret' : 'New coffret' }}</h2>
    <form [formGroup]="form" (ngSubmit)="submit()" novalidate>
      <mat-dialog-content>
        <div class="form-grid">
          <mat-form-field>
            <mat-label>Name (French)</mat-label>
            <input matInput formControlName="nameFr" cdkFocusInitial />
            <mat-error>Required</mat-error>
          </mat-form-field>
          <mat-form-field>
            <mat-label>Name (Arabic)</mat-label>
            <input matInput formControlName="nameAr" dir="rtl" lang="ar" />
            <mat-error>Required</mat-error>
          </mat-form-field>

          <mat-form-field>
            <mat-label>Capacity</mat-label>
            <input matInput type="number" min="6" max="300" step="6" formControlName="capacity" />
            <span matTextSuffix>pieces</span>
            <mat-hint>A multiple of 6, so halves and thirds are whole</mat-hint>
            <mat-error>A multiple of 6 between 6 and 300</mat-error>
          </mat-form-field>
          <mat-form-field>
            <mat-label>Display order</mat-label>
            <input matInput type="number" min="0" formControlName="sortOrder" />
          </mat-form-field>

          <div class="span-2 pricing">
            <span class="eyebrow">Pricing</span>
            <mat-radio-group formControlName="priceMode" aria-label="Pricing mode">
              <mat-radio-button value="PerPiece">
                <strong>Per piece</strong>
                <small>Sum of the chosen sweets' prices</small>
              </mat-radio-button>
              <mat-radio-button value="Fixed">
                <strong>Fixed price</strong>
                <small>Same price whatever is inside</small>
              </mat-radio-button>
            </mat-radio-group>
          </div>

          @if (priceMode() === 'Fixed') {
            <mat-form-field>
              <mat-label>Fixed price</mat-label>
              <input matInput type="number" min="0.001" step="0.5" formControlName="fixedPrice" />
              <span matTextSuffix>DT</span>
              <mat-error>Enter a price above 0</mat-error>
            </mat-form-field>
          }

          <mat-form-field class="span-2">
            <mat-label>Image URL</mat-label>
            <input matInput formControlName="imageUrl" placeholder="https://…" />
          </mat-form-field>
        </div>
      </mat-dialog-content>

      <mat-dialog-actions class="dialog-actions">
        <button type="button" class="btn" mat-dialog-close>Cancel</button>
        <button type="submit" class="btn btn--primary" [disabled]="store.saving()">
          @if (store.saving()) {
            <mat-spinner diameter="16" />
          }
          {{ box ? 'Save changes' : 'Create coffret' }}
        </button>
      </mat-dialog-actions>
    </form>
  `,
  styles: `
    .pricing {
      display: flex;
      flex-direction: column;
      gap: 0.5rem;
      margin-bottom: 0.75rem;
    }

    mat-radio-group {
      display: grid;
      grid-template-columns: 1fr 1fr;
      gap: 0.5rem;
    }

    mat-radio-button {
      padding: 0.4rem 0.6rem 0.4rem 0;
      border: 1px solid var(--gs-line);
      border-radius: 12px;
    }

    strong {
      display: block;
      font-weight: 500;
    }

    small {
      color: var(--gs-muted);
    }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class BoxFormDialog {
  readonly box = inject<Box | null>(MAT_DIALOG_DATA);
  readonly store = inject(BoxesStore);
  private readonly dialogRef = inject(MatDialogRef<BoxFormDialog>);

  readonly form = inject(NonNullableFormBuilder).group({
    nameFr: [this.box?.nameFr ?? '', [Validators.required, Validators.maxLength(200)]],
    nameAr: [this.box?.nameAr ?? '', [Validators.required, Validators.maxLength(200)]],
    capacity: [this.box?.capacity ?? 30, [Validators.required, Validators.min(6), Validators.max(300), multipleOfSix]],
    sortOrder: [this.box?.sortOrder ?? 0, Validators.min(0)],
    priceMode: [this.box?.priceMode ?? ('PerPiece' as BoxPriceMode)],
    fixedPrice: [this.box?.fixedPrice ?? 0],
    imageUrl: [this.box?.imageUrl ?? '', Validators.maxLength(500)]
  });

  readonly priceMode = toSignal(this.form.controls.priceMode.valueChanges, {
    initialValue: this.form.controls.priceMode.value
  });

  constructor() {
    // A fixed price is only required (and only validated) in "Fixed" mode.
    const applyMode = (mode: BoxPriceMode) => {
      const control = this.form.controls.fixedPrice;
      control.setValidators(mode === 'Fixed' ? [Validators.required, Validators.min(0.001)] : []);
      control.updateValueAndValidity({ emitEvent: false });
    };
    applyMode(this.form.controls.priceMode.value);
    this.form.controls.priceMode.valueChanges.pipe(takeUntilDestroyed()).subscribe(applyMode);
  }

  async submit(): Promise<void> {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }
    const value = this.form.getRawValue();
    const ok = await this.store.save(
      {
        nameFr: value.nameFr,
        nameAr: value.nameAr,
        capacity: Number(value.capacity),
        sortOrder: Number(value.sortOrder),
        priceMode: value.priceMode,
        fixedPrice: value.priceMode === 'Fixed' ? Number(value.fixedPrice) : null,
        imageUrl: value.imageUrl.trim() || null
      },
      this.box?.id
    );
    if (ok) {
      this.dialogRef.close(true);
    }
  }
}

/** Same rule as the API: every split (halves, thirds, one-third/two-thirds) must be whole. */
export function multipleOfSix(control: AbstractControl): ValidationErrors | null {
  const value = Number(control.value);
  return Number.isInteger(value) && value % 6 === 0 ? null : { multipleOfSix: true };
}
