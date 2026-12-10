import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { NonNullableFormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { MAT_DIALOG_DATA, MatDialogModule, MatDialogRef } from '@angular/material/dialog';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { Category } from '../../../core/models/api.models';
import { CategoriesStore } from '../data-access/catalog.stores';
import { SLUG_PATTERN, slugify } from './slugify';

@Component({
  selector: 'adm-category-form-dialog',
  imports: [ReactiveFormsModule, MatDialogModule, MatFormFieldModule, MatInputModule, MatProgressSpinnerModule],
  template: `
    <h2 mat-dialog-title>{{ category ? 'Edit category' : 'New category' }}</h2>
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
            <mat-label>Slug</mat-label>
            <input matInput formControlName="slug" (input)="slugTouched = true" />
            <mat-hint>Used in links, e.g. /baklawa</mat-hint>
            @if (form.controls.slug.hasError('pattern')) {
              <mat-error>Lowercase letters, digits and dashes only</mat-error>
            } @else {
              <mat-error>Required</mat-error>
            }
          </mat-form-field>
          <mat-form-field>
            <mat-label>Display order</mat-label>
            <input matInput type="number" min="0" formControlName="sortOrder" />
            <mat-hint>Lower numbers appear first</mat-hint>
          </mat-form-field>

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
          {{ category ? 'Save changes' : 'Create category' }}
        </button>
      </mat-dialog-actions>
    </form>
  `,
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class CategoryFormDialog {
  readonly category = inject<Category | null>(MAT_DIALOG_DATA);
  readonly store = inject(CategoriesStore);
  private readonly dialogRef = inject(MatDialogRef<CategoryFormDialog>);

  /** Once the admin edits the slug by hand we stop deriving it from the name. */
  slugTouched = Boolean(this.category);

  readonly form = inject(NonNullableFormBuilder).group({
    nameFr: [this.category?.nameFr ?? '', [Validators.required, Validators.maxLength(200)]],
    nameAr: [this.category?.nameAr ?? '', [Validators.required, Validators.maxLength(200)]],
    slug: [this.category?.slug ?? '', [Validators.required, Validators.pattern(SLUG_PATTERN)]],
    sortOrder: [this.category?.sortOrder ?? this.store.entities().length + 1, Validators.min(0)],
    imageUrl: [this.category?.imageUrl ?? '', Validators.maxLength(500)]
  });

  constructor() {
    this.form.controls.nameFr.valueChanges.pipe(takeUntilDestroyed()).subscribe((name) => {
      if (!this.slugTouched) {
        this.form.controls.slug.setValue(slugify(name));
      }
    });
  }

  async submit(): Promise<void> {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }
    const value = this.form.getRawValue();
    const ok = await this.store.save(
      { ...value, sortOrder: Number(value.sortOrder), imageUrl: value.imageUrl.trim() || null },
      this.category?.id
    );
    if (ok) {
      this.dialogRef.close(true);
    }
  }
}
