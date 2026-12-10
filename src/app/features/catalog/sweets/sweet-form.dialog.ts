import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { NonNullableFormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { MAT_DIALOG_DATA, MatDialogModule, MatDialogRef } from '@angular/material/dialog';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { MatSelectModule } from '@angular/material/select';
import { Sweet } from '../../../core/models/api.models';
import { ThumbComponent } from '../../../shared/ui/thumb.component';
import { CategoriesStore, SweetsStore } from '../data-access/catalog.stores';

@Component({
  selector: 'adm-sweet-form-dialog',
  imports: [
    ReactiveFormsModule,
    MatDialogModule,
    MatFormFieldModule,
    MatInputModule,
    MatSelectModule,
    MatProgressSpinnerModule,
    ThumbComponent
  ],
  template: `
    <h2 mat-dialog-title>{{ sweet ? 'Edit sweet' : 'New sweet' }}</h2>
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
            <mat-label>Category</mat-label>
            <mat-select formControlName="categoryId">
              @for (category of categories.options(); track category.id) {
                <mat-option [value]="category.id">
                  {{ category.nameFr }}{{ category.isActive ? '' : ' (hidden)' }}
                </mat-option>
              }
            </mat-select>
            <mat-error>Choose a category</mat-error>
          </mat-form-field>
          <mat-form-field>
            <mat-label>Price per piece</mat-label>
            <input matInput type="number" min="0.001" step="0.1" formControlName="pricePerPiece" />
            <span matTextSuffix>DT</span>
            <mat-error>Enter a price above 0</mat-error>
          </mat-form-field>

          <div class="span-2 image-row">
            <adm-thumb [name]="form.controls.nameFr.value || '?'" [url]="imageUrl() || null" style="--size: 56px" />
            <mat-form-field>
              <mat-label>Image URL</mat-label>
              <input matInput formControlName="imageUrl" placeholder="https://…" />
              <mat-hint>Optional — shown on the storefront card.</mat-hint>
            </mat-form-field>
          </div>
        </div>
      </mat-dialog-content>

      <mat-dialog-actions class="dialog-actions">
        <button type="button" class="btn" mat-dialog-close>Cancel</button>
        <button type="submit" class="btn btn--primary" [disabled]="sweets.saving()">
          @if (sweets.saving()) {
            <mat-spinner diameter="16" />
          }
          {{ sweet ? 'Save changes' : 'Create sweet' }}
        </button>
      </mat-dialog-actions>
    </form>
  `,
  styles: `
    .image-row {
      display: flex;
      align-items: flex-start;
      gap: 0.9rem;

      adm-thumb {
        margin-top: 4px;
      }

      mat-form-field {
        flex: 1;
      }
    }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class SweetFormDialog {
  readonly sweet = inject<Sweet | null>(MAT_DIALOG_DATA);
  readonly sweets = inject(SweetsStore);
  readonly categories = inject(CategoriesStore);
  private readonly dialogRef = inject(MatDialogRef<SweetFormDialog>);

  readonly form = inject(NonNullableFormBuilder).group({
    nameFr: [this.sweet?.nameFr ?? '', [Validators.required, Validators.maxLength(200)]],
    nameAr: [this.sweet?.nameAr ?? '', [Validators.required, Validators.maxLength(200)]],
    categoryId: [this.sweet?.categoryId ?? '', Validators.required],
    pricePerPiece: [this.sweet?.pricePerPiece ?? 0, [Validators.required, Validators.min(0.001)]],
    imageUrl: [this.sweet?.imageUrl ?? '', Validators.maxLength(500)]
  });

  readonly imageUrl = toSignal(this.form.controls.imageUrl.valueChanges, {
    initialValue: this.form.controls.imageUrl.value
  });

  async submit(): Promise<void> {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }
    const value = this.form.getRawValue();
    const ok = await this.sweets.save(
      { ...value, pricePerPiece: Number(value.pricePerPiece), imageUrl: value.imageUrl.trim() || null },
      this.sweet?.id
    );
    if (ok) {
      this.dialogRef.close(true);
    }
  }
}
