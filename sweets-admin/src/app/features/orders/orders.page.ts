import { DatePipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, effect, inject, input, untracked } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormControl, ReactiveFormsModule } from '@angular/forms';
import { MatDialog } from '@angular/material/dialog';
import { MatIconModule } from '@angular/material/icon';
import { MatTooltipModule } from '@angular/material/tooltip';
import { Router } from '@angular/router';
import { debounceTime, distinctUntilChanged, filter } from 'rxjs';
import { ORDER_STATUSES, OrderStatus } from '../../core/models/api.models';
import { TndPipe } from '../../shared/pipes/tnd.pipe';
import { openConfirm } from '../../shared/ui/confirm-dialog.component';
import { ORDER_STATUS_META } from '../../shared/ui/order-status';
import { PageHeaderComponent } from '../../shared/ui/page-header.component';
import { EmptyStateComponent, LoadingComponent } from '../../shared/ui/state-views.component';
import { StatusBadgeComponent } from '../../shared/ui/status-badge.component';
import { OrdersStore } from './data-access/orders.store';
import { OrderDetailPanelComponent } from './ui/order-detail-panel.component';

@Component({
  selector: 'adm-orders-page',
  imports: [
    DatePipe,
    ReactiveFormsModule,
    MatIconModule,
    MatTooltipModule,
    TndPipe,
    PageHeaderComponent,
    StatusBadgeComponent,
    EmptyStateComponent,
    LoadingComponent,
    OrderDetailPanelComponent
  ],
  templateUrl: './orders.page.html',
  styleUrl: './orders.page.scss',
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class OrdersPage {
  readonly store = inject(OrdersStore);
  private readonly router = inject(Router);
  private readonly dialog = inject(MatDialog);

  /** `?order=<id>` — the order shown in the side panel; makes orders linkable. */
  readonly order = input<string>();

  readonly statuses = ORDER_STATUSES;
  readonly meta = ORDER_STATUS_META;
  readonly search = new FormControl(this.store.query().search, { nonNullable: true });

  constructor() {
    this.search.valueChanges
      .pipe(debounceTime(300), distinctUntilChanged(), takeUntilDestroyed())
      .subscribe((term) => this.store.setSearch(term));

    // The URL is the source of truth for which order is open.
    effect(() => {
      const id = this.order();
      untracked(() => (id ? this.store.openOrder(id) : this.store.closeOrder()));
    });
  }

  select(id: string): void {
    void this.router.navigate([], { queryParams: { order: id }, queryParamsHandling: 'merge' });
  }

  closePanel(): void {
    void this.router.navigate([], { queryParams: { order: null }, queryParamsHandling: 'merge' });
  }

  changeStatus(status: OrderStatus): void {
    const order = this.store.detail();
    if (!order) {
      return;
    }

    if (status !== 'Cancelled') {
      this.store.changeStatus({ id: order.id, status });
      return;
    }

    openConfirm(this.dialog, {
      title: `Cancel ${order.reference}?`,
      message: `${order.customerName}'s order will be cancelled. This cannot be undone.`,
      confirmLabel: 'Cancel order',
      danger: true
    })
      .pipe(filter(Boolean))
      .subscribe(() => this.store.changeStatus({ id: order.id, status }));
  }
}
