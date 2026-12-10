import { ChangeDetectionStrategy, Component, Injector, inject } from '@angular/core';
import { MatDialog } from '@angular/material/dialog';
import { MatIconModule } from '@angular/material/icon';
import { MatSlideToggleModule } from '@angular/material/slide-toggle';
import { MatTooltipModule } from '@angular/material/tooltip';
import { Category } from '../../../core/models/api.models';
import { PageHeaderComponent } from '../../../shared/ui/page-header.component';
import { EmptyStateComponent, LoadingComponent } from '../../../shared/ui/state-views.component';
import { ThumbComponent } from '../../../shared/ui/thumb.component';
import { CategoriesStore } from '../data-access/catalog.stores';
import { CategoryFormDialog } from './category-form.dialog';

@Component({
  selector: 'adm-categories-page',
  imports: [
    MatIconModule,
    MatSlideToggleModule,
    MatTooltipModule,
    PageHeaderComponent,
    EmptyStateComponent,
    LoadingComponent,
    ThumbComponent
  ],
  template: `
    <adm-page-header eyebrow="Catalog" title="Categories" subtitle="How sweets are grouped on the storefront filter bar.">
      <button type="button" class="btn btn--primary" (click)="openForm()">
        <mat-icon>add</mat-icon>
        New category
      </button>
    </adm-page-header>

    <section class="card catalog-card">
      <div class="toolbar">
        <label class="search">
          <mat-icon>search</mat-icon>
          <input
            type="search"
            placeholder="Search categories"
            aria-label="Search categories"
            [value]="store.search()"
            (input)="store.setSearch($any($event.target).value)"
          />
        </label>
        <div class="toolbar__end">
          <span class="num">{{ store.activeCount() }} visible · {{ store.entities().length }} total</span>
          <mat-slide-toggle [checked]="store.showInactive()" (change)="store.setShowInactive($event.checked)">
            Show hidden
          </mat-slide-toggle>
        </div>
      </div>

      @if (store.error(); as error) {
        <adm-empty-state icon="cloud_off" tone="error" title="Categories could not be loaded" [message]="error" actionLabel="Try again" (action)="store.load()" />
      } @else if (store.isPending() && store.entities().length === 0) {
        <adm-loading />
      } @else if (store.visible().length === 0) {
        <adm-empty-state icon="category" title="No categories" message="Create a category to start grouping sweets." />
      } @else {
        <div class="table-wrap">
          <table class="data-table">
            <thead>
              <tr>
                <th>Category</th>
                <th class="hide-sm">Slug</th>
                <th class="t-right">Order</th>
                <th class="t-right">Sweets</th>
                <th>Visible</th>
                <th><span class="cdk-visually-hidden">Actions</span></th>
              </tr>
            </thead>
            <tbody>
              @for (category of store.visible(); track category.id) {
                <tr [class.is-muted]="!category.isActive">
                  <td>
                    <div class="name-cell">
                      <adm-thumb [name]="category.nameFr" [url]="category.imageUrl" />
                      <div>
                        <span class="t-strong">{{ category.nameFr }}</span>
                        <span class="t-sub" lang="ar" dir="rtl">{{ category.nameAr }}</span>
                      </div>
                    </div>
                  </td>
                  <td class="hide-sm"><code>{{ category.slug }}</code></td>
                  <td class="t-right num">{{ category.sortOrder }}</td>
                  <td class="t-right num">{{ category.sweetCount }}</td>
                  <td>
                    <mat-slide-toggle
                      [checked]="category.isActive"
                      (change)="store.setActive(category, $event.checked)"
                      [attr.aria-label]="'Show ' + category.nameFr"
                    />
                  </td>
                  <td class="t-actions">
                    <button type="button" class="icon-btn" (click)="openForm(category)" matTooltip="Edit" [attr.aria-label]="'Edit ' + category.nameFr">
                      <mat-icon>edit</mat-icon>
                    </button>
                  </td>
                </tr>
              }
            </tbody>
          </table>
        </div>
      }
    </section>
  `,
  styleUrl: '../catalog-page.scss',
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class CategoriesPage {
  readonly store = inject(CategoriesStore);
  private readonly dialog = inject(MatDialog);
  private readonly injector = inject(Injector);

  openForm(category: Category | null = null): void {
    this.dialog.open(CategoryFormDialog, { data: category, width: '620px', injector: this.injector });
  }
}
