import { HttpErrorResponse } from '@angular/common/http';
import { DecimalPipe } from '@angular/common';
import { Component, OnInit, computed, inject, input, signal } from '@angular/core';
import { MatIconModule } from '@angular/material/icon';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { MatSnackBar, MatSnackBarModule } from '@angular/material/snack-bar';
import { RouterLink } from '@angular/router';
import { MyOrderDetail, ORDER_JOURNEY } from '../../core/models/order.models';
import { I18nService } from '../../core/services/i18n.service';
import { OrdersService } from '../../core/services/orders.service';
import { apiErrorMessage } from '../../core/utils/api-error';
import { formatLongDate } from '../../core/utils/shop-dates';
import { SiteFooterComponent } from '../../shared/components/site-footer.component';
import { SiteHeaderComponent } from '../../shared/components/site-header.component';
import { journeyIndex, statusClass } from './order-labels';

@Component({
  selector: 'app-order-detail-page',
  imports: [
    DecimalPipe,
    RouterLink,
    MatIconModule,
    MatProgressSpinnerModule,
    MatSnackBarModule,
    SiteHeaderComponent,
    SiteFooterComponent
  ],
  templateUrl: './order-detail.page.html',
  styleUrl: './order-detail.page.scss'
})
export class OrderDetailPage implements OnInit {
  private readonly ordersApi = inject(OrdersService);
  private readonly snackBar = inject(MatSnackBar);
  readonly i18n = inject(I18nService);

  /** Route parameter and query parameter, bound by the router. */
  readonly id = input.required<string>();
  readonly placed = input<string | undefined>();

  readonly order = signal<MyOrderDetail | null>(null);
  readonly loading = signal(true);
  readonly notFound = signal(false);
  readonly failed = signal(false);
  readonly cancelling = signal(false);

  readonly journey = ORDER_JOURNEY;
  readonly statusClass = statusClass;
  readonly step = computed(() => {
    const order = this.order();
    return order ? journeyIndex(order.status) : 0;
  });
  /** When each status was reached (the latest time if it was reached more than once). */
  readonly reachedAt = computed(() => {
    const map = new Map<string, string>();
    for (const step of this.order()?.history ?? []) {
      map.set(step.status, step.at);
    }
    return map;
  });
  readonly justPlaced = computed(() => this.placed() === '1' && this.order()?.status === 'Pending');

  ngOnInit(): void {
    this.load();
  }

  load(): void {
    this.loading.set(true);
    this.failed.set(false);
    this.ordersApi.get(this.id()).subscribe({
      next: (order) => {
        this.order.set(order);
        this.loading.set(false);
      },
      error: (err: unknown) => {
        this.loading.set(false);
        if (err instanceof HttpErrorResponse && (err.status === 404 || err.status === 400)) {
          this.notFound.set(true);
        } else {
          this.failed.set(true);
        }
      }
    });
  }

  cancel(): void {
    const order = this.order();
    if (!order?.canCancel || this.cancelling()) {
      return;
    }
    if (!window.confirm(this.i18n.t('orders.cancelConfirm', { ref: order.reference }))) {
      return;
    }

    this.cancelling.set(true);
    this.ordersApi.cancel(order.id).subscribe({
      next: (updated) => {
        this.order.set(updated);
        this.cancelling.set(false);
        this.snackBar.open(this.i18n.t('orders.cancelled'), this.i18n.t('builder.snackOk'), { duration: 3500 });
      },
      error: (err: unknown) => {
        this.cancelling.set(false);
        this.snackBar.open(apiErrorMessage(err, this.i18n, 'orders.loadError'), this.i18n.t('builder.snackClose'), {
          duration: 5000
        });
        this.load(); // the atelier may have moved it on meanwhile
      }
    });
  }

  longDate(isoDate: string): string {
    return formatLongDate(isoDate, this.i18n.lang());
  }

  shortDateTime(value: string): string {
    return new Intl.DateTimeFormat(this.i18n.lang() === 'fr' ? 'fr-FR' : 'en-GB', {
      day: 'numeric',
      month: 'short',
      hour: '2-digit',
      minute: '2-digit',
      timeZone: 'Africa/Tunis'
    }).format(new Date(value));
  }

  dateTime(value: string): string {
    return new Intl.DateTimeFormat(this.i18n.lang() === 'fr' ? 'fr-FR' : 'en-GB', {
      dateStyle: 'medium',
      timeStyle: 'short',
      timeZone: 'Africa/Tunis'
    }).format(new Date(value));
  }
}
