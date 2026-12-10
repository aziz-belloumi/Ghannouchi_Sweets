import { DecimalPipe } from '@angular/common';
import { Component, OnInit, inject, signal } from '@angular/core';
import { MatIconModule } from '@angular/material/icon';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { RouterLink } from '@angular/router';
import { MyOrderSummary } from '../../core/models/order.models';
import { I18nService } from '../../core/services/i18n.service';
import { OrdersService } from '../../core/services/orders.service';
import { formatLongDate } from '../../core/utils/shop-dates';
import { SiteFooterComponent } from '../../shared/components/site-footer.component';
import { SiteHeaderComponent } from '../../shared/components/site-header.component';
import { statusClass } from './order-labels';

@Component({
  selector: 'app-orders-page',
  imports: [DecimalPipe, RouterLink, MatIconModule, MatProgressSpinnerModule, SiteHeaderComponent, SiteFooterComponent],
  template: `
    <app-site-header />

    <main class="gs-page">
      <header class="gs-page-head">
        <span class="gs-eyebrow">{{ i18n.t('orders.eyebrow') }}</span>
        <h1>{{ i18n.t('orders.title') }}</h1>
        <p>{{ i18n.t('orders.subtitle') }}</p>
      </header>

      @if (loading()) {
        <div class="state"><mat-spinner diameter="32" /></div>
      } @else if (failed()) {
        <section class="gs-empty">
          <mat-icon>cloud_off</mat-icon>
          <p>{{ i18n.t('orders.loadError') }}</p>
          <button type="button" class="gs-btn gs-btn--ghost" (click)="load()">{{ i18n.t('orders.retry') }}</button>
        </section>
      } @else if (orders().length === 0) {
        <section class="gs-empty">
          <mat-icon>redeem</mat-icon>
          <h2>{{ i18n.t('orders.empty') }}</h2>
          <a routerLink="/builder" class="gs-btn">{{ i18n.t('nav.compose') }}</a>
        </section>
      } @else {
        <ul class="list">
          @for (order of orders(); track order.id) {
            <li>
              <a class="gs-card row" [routerLink]="['/orders', order.id]">
                <div class="row__main">
                  <span class="row__ref gs-num">{{ order.reference }}</span>
                  <strong>{{ order.boxNameFr }}</strong>
                  <small>
                    {{ i18n.t('orders.placedOn', { date: day(order.createdAt) }) }}
                    @if (order.requestedDate) {
                      · {{ i18n.t('orders.forDate', { date: longDate(order.requestedDate) }) }}
                    }
                  </small>
                </div>
                <span [class]="statusClass(order.status)">{{ i18n.t('status.' + order.status) }}</span>
                <span class="row__price gs-num">{{ order.totalPrice | number: '1.2-3' }} <small>TND</small></span>
                <mat-icon class="row__chevron">chevron_right</mat-icon>
              </a>
            </li>
          }
        </ul>
      }
    </main>

    <app-site-footer />
  `,
  styles: `
    .state {
      display: grid;
      place-items: center;
      padding: 4rem 0;
    }

    .list {
      display: grid;
      gap: 0.75rem;
      margin: 0;
      padding: 0;
      list-style: none;
    }

    .row {
      display: grid;
      grid-template-columns: minmax(0, 1fr) auto auto auto;
      align-items: center;
      gap: 1.25rem;
      color: inherit;
      text-decoration: none;
      transition: border-color 200ms var(--gs-ease), box-shadow 200ms var(--gs-ease), transform 200ms var(--gs-ease);

      &:hover {
        border-color: var(--gs-gold-soft);
        box-shadow: var(--gs-shadow);
        transform: translateY(-1px);
      }
    }

    .row__main {
      display: grid;
      gap: 0.2rem;
      min-width: 0;

      strong {
        font-family: var(--gs-font-display);
        font-size: 1.3rem;
        font-weight: 600;
      }

      small {
        color: var(--gs-muted);
        font-size: 0.84rem;
      }
    }

    .row__ref {
      font-size: 0.74rem;
      letter-spacing: 0.16em;
      color: var(--gs-gold-deep);
    }

    .row__price {
      font-family: var(--gs-font-display);
      font-size: 1.35rem;
      font-weight: 600;

      small {
        font-family: var(--gs-font-sans);
        font-size: 0.72rem;
        color: var(--gs-muted);
      }
    }

    .row__chevron {
      color: var(--gs-muted);
    }

    @media (max-width: 640px) {
      .row {
        grid-template-columns: minmax(0, 1fr) auto;
        gap: 0.75rem;
      }

      .row__main {
        grid-column: 1 / -1;
      }

      .row__chevron {
        display: none;
      }
    }
  `
})
export class OrdersPage implements OnInit {
  private readonly ordersApi = inject(OrdersService);
  readonly i18n = inject(I18nService);

  readonly orders = signal<MyOrderSummary[]>([]);
  readonly loading = signal(true);
  readonly failed = signal(false);
  readonly statusClass = statusClass;

  ngOnInit(): void {
    this.load();
  }

  load(): void {
    this.loading.set(true);
    this.failed.set(false);
    this.ordersApi.mine().subscribe({
      next: (orders) => {
        this.orders.set(orders);
        this.loading.set(false);
      },
      error: () => {
        this.failed.set(true);
        this.loading.set(false);
      }
    });
  }

  longDate(isoDate: string): string {
    return formatLongDate(isoDate, this.i18n.lang());
  }

  /** The day an order was placed, in the shop's calendar. */
  day(createdAt: string): string {
    return new Intl.DateTimeFormat(this.i18n.lang() === 'fr' ? 'fr-FR' : 'en-GB', {
      day: 'numeric',
      month: 'short',
      year: 'numeric',
      timeZone: 'Africa/Tunis'
    }).format(new Date(createdAt));
  }
}
