import { ChangeDetectionStrategy, Component, Injector, inject } from '@angular/core';
import { MatDialog } from '@angular/material/dialog';
import { MatIconModule } from '@angular/material/icon';
import { MatSlideToggleModule } from '@angular/material/slide-toggle';
import { MatTooltipModule } from '@angular/material/tooltip';
import { Box } from '../../../core/models/api.models';
import { TndPipe } from '../../../shared/pipes/tnd.pipe';
import { PageHeaderComponent } from '../../../shared/ui/page-header.component';
import { EmptyStateComponent, LoadingComponent } from '../../../shared/ui/state-views.component';
import { BoxesStore } from '../data-access/catalog.stores';
import { BoxFormDialog } from './box-form.dialog';

@Component({
  selector: 'adm-boxes-page',
  imports: [
    MatIconModule,
    MatSlideToggleModule,
    MatTooltipModule,
    TndPipe,
    PageHeaderComponent,
    EmptyStateComponent,
    LoadingComponent
  ],
  template: `
    <adm-page-header eyebrow="Catalog" title="Coffrets" subtitle="Box sizes customers can fill, and how they are priced.">
      <button type="button" class="btn btn--primary" (click)="openForm()">
        <mat-icon>add</mat-icon>
        New coffret
      </button>
    </adm-page-header>

    <section class="card catalog-card">
      <div class="toolbar">
        <label class="search">
          <mat-icon>search</mat-icon>
          <input
            type="search"
            placeholder="Search coffrets"
            aria-label="Search coffrets"
            [value]="store.search()"
            (input)="store.setSearch($any($event.target).value)"
          />
        </label>
        <div class="toolbar__end">
          <span class="num">{{ store.activeCount() }} on sale · {{ store.entities().length }} total</span>
          <mat-slide-toggle [checked]="store.showInactive()" (change)="store.setShowInactive($event.checked)">
            Show hidden
          </mat-slide-toggle>
        </div>
      </div>

      @if (store.error(); as error) {
        <adm-empty-state icon="cloud_off" tone="error" title="Coffrets could not be loaded" [message]="error" actionLabel="Try again" (action)="store.load()" />
      } @else if (store.isPending() && store.entities().length === 0) {
        <adm-loading />
      } @else if (store.visible().length === 0) {
        <adm-empty-state icon="inventory_2" title="No coffrets" message="Create a box size so customers can start composing." />
      } @else {
        <div class="table-wrap">
          <table class="data-table">
            <thead>
              <tr>
                <th>Coffret</th>
                <th class="t-right">Capacity</th>
                <th>Pricing</th>
                <th class="t-right hide-sm">Order</th>
                <th>On sale</th>
                <th><span class="cdk-visually-hidden">Actions</span></th>
              </tr>
            </thead>
            <tbody>
              @for (box of store.visible(); track box.id) {
                <tr [class.is-muted]="!box.isActive">
                  <td>
                    <span class="t-strong">{{ box.nameFr }}</span>
                    <span class="t-sub" lang="ar" dir="rtl" style="text-align: left">{{ box.nameAr }}</span>
                  </td>
                  <td class="t-right num">{{ box.capacity }} pcs</td>
                  <td>
                    @if (box.priceMode === 'Fixed') {
                      <span class="pill">Fixed · {{ box.fixedPrice | tnd }}</span>
                    } @else {
                      <span class="pill">Per piece</span>
                    }
                  </td>
                  <td class="t-right num hide-sm">{{ box.sortOrder }}</td>
                  <td>
                    <mat-slide-toggle
                      [checked]="box.isActive"
                      (change)="store.setActive(box, $event.checked)"
                      [attr.aria-label]="'Sell ' + box.nameFr"
                    />
                  </td>
                  <td class="t-actions">
                    <button type="button" class="icon-btn" (click)="openForm(box)" matTooltip="Edit" [attr.aria-label]="'Edit ' + box.nameFr">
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
export class BoxesPage {
  readonly store = inject(BoxesStore);
  private readonly dialog = inject(MatDialog);
  private readonly injector = inject(Injector);

  openForm(box: Box | null = null): void {
    this.dialog.open(BoxFormDialog, { data: box, width: '620px', injector: this.injector });
  }
}
