import { DatePipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { MatIconModule } from '@angular/material/icon';
import { TndPipe } from '../../shared/pipes/tnd.pipe';
import { PageHeaderComponent } from '../../shared/ui/page-header.component';
import { EmptyStateComponent, LoadingComponent } from '../../shared/ui/state-views.component';
import { CustomerSort, CustomersStore } from './data-access/customers.store';

@Component({
  selector: 'adm-customers-page',
  imports: [DatePipe, MatIconModule, TndPipe, PageHeaderComponent, EmptyStateComponent, LoadingComponent],
  providers: [CustomersStore],
  template: `
    <adm-page-header eyebrow="People" title="Customers" subtitle="Everyone who created an account on the storefront." />

    <div class="kpis">
      <div class="kpi card"><span class="eyebrow">Accounts</span><strong class="num">{{ store.totals().count }}</strong></div>
      <div class="kpi card"><span class="eyebrow">Have ordered</span><strong class="num">{{ store.totals().buyers }}</strong></div>
      <div class="kpi card"><span class="eyebrow">Came back</span><strong class="num">{{ store.totals().repeat }}</strong></div>
      <div class="kpi card"><span class="eyebrow">Lifetime revenue</span><strong class="num">{{ store.totals().revenue | tnd: 'compact' }}</strong></div>
    </div>

    <section class="card list">
      <div class="toolbar">
        <label class="search">
          <mat-icon>search</mat-icon>
          <input
            type="search"
            placeholder="Name or email"
            aria-label="Search customers"
            [value]="store.search()"
            (input)="store.setSearch($any($event.target).value)"
          />
        </label>
        <div class="chips" aria-label="Sort customers">
          @for (option of sortOptions; track option.value) {
            <button
              type="button"
              class="chip"
              [class.is-active]="store.sort() === option.value"
              [attr.aria-pressed]="store.sort() === option.value"
              (click)="store.setSort(option.value)"
            >
              {{ option.label }}
            </button>
          }
        </div>
      </div>

      @if (store.error(); as error) {
        <adm-empty-state icon="cloud_off" tone="error" title="Customers could not be loaded" [message]="error" actionLabel="Try again" (action)="store.load()" />
      } @else if (store.isPending() && store.customers().length === 0) {
        <adm-loading />
      } @else if (store.visible().length === 0) {
        <adm-empty-state icon="group" title="No customers found" [message]="store.search() ? 'Try another name or email.' : 'Customers appear here after they sign up.'" />
      } @else {
        <div class="table-wrap">
          <table class="data-table">
            <thead>
              <tr>
                <th>Customer</th>
                <th class="t-right">Orders</th>
                <th class="t-right">Spent</th>
                <th>Last order</th>
              </tr>
            </thead>
            <tbody>
              @for (customer of store.visible(); track customer.id) {
                <tr>
                  <td>
                    <div class="who">
                      <span class="who__avatar">{{ customer.fullName.charAt(0) || '?' }}</span>
                      <div>
                        <span class="t-strong">{{ customer.fullName || '—' }}</span>
                        <a class="t-sub" [href]="'mailto:' + customer.email">{{ customer.email }}</a>
                      </div>
                    </div>
                  </td>
                  <td class="t-right num">{{ customer.orderCount }}</td>
                  <td class="t-right t-strong num">{{ customer.totalSpent | tnd }}</td>
                  <td>{{ customer.lastOrderAt ? (customer.lastOrderAt | date: 'd MMM y') : '—' }}</td>
                </tr>
              }
            </tbody>
          </table>
        </div>
      }
    </section>
  `,
  styles: `
    .kpis {
      display: grid;
      grid-template-columns: repeat(4, 1fr);
      gap: 1rem;
      margin-bottom: 1.25rem;
    }

    .kpi {
      display: flex;
      flex-direction: column;
      gap: 0.25rem;
      padding: 1rem 1.25rem;

      strong {
        font-family: var(--gs-font-display);
        font-size: 1.9rem;
        font-weight: 600;
        line-height: 1.1;
      }
    }

    .list {
      overflow: hidden;
    }

    .who {
      display: flex;
      align-items: center;
      gap: 0.75rem;

      a {
        text-decoration: none;
      }
    }

    .who__avatar {
      display: grid;
      place-items: center;
      width: 36px;
      height: 36px;
      border-radius: 50%;
      background: var(--gs-cream);
      font-family: var(--gs-font-display);
      font-size: 1.05rem;
      font-weight: 700;
    }

    @media (max-width: 860px) {
      .kpis {
        grid-template-columns: repeat(2, 1fr);
      }
    }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class CustomersPage {
  readonly store = inject(CustomersStore);

  readonly sortOptions: { value: CustomerSort; label: string }[] = [
    { value: 'spent', label: 'Top spenders' },
    { value: 'orders', label: 'Most orders' },
    { value: 'recent', label: 'Recent' },
    { value: 'name', label: 'A–Z' }
  ];
}
