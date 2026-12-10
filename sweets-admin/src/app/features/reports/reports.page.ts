import { DatePipe, formatDate } from '@angular/common';
import { ChangeDetectionStrategy, Component, LOCALE_ID, computed, effect, inject } from '@angular/core';
import { MatIconModule } from '@angular/material/icon';
import { MatProgressBarModule } from '@angular/material/progress-bar';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { ReportBasis } from '../../core/models/api.models';
import { RevenueChartComponent } from '../../shared/charts/revenue-chart.component';
import { TndPipe } from '../../shared/pipes/tnd.pipe';
import { PageHeaderComponent } from '../../shared/ui/page-header.component';
import { EmptyStateComponent, LoadingComponent } from '../../shared/ui/state-views.component';
import { StatusBadgeComponent } from '../../shared/ui/status-badge.component';
import { downloadTextFile, ordersToCsv } from './data-access/orders-csv';
import { describeRange } from './data-access/report-period';
import { ReportsStore } from './data-access/reports.store';
import { DeltaBadgeComponent } from './ui/delta-badge.component';
import { PeriodPickerComponent } from './ui/period-picker.component';

@Component({
  selector: 'adm-reports-page',
  imports: [
    DatePipe,
    RouterLink,
    MatIconModule,
    MatProgressBarModule,
    TndPipe,
    PageHeaderComponent,
    EmptyStateComponent,
    LoadingComponent,
    StatusBadgeComponent,
    RevenueChartComponent,
    DeltaBadgeComponent,
    PeriodPickerComponent
  ],
  providers: [ReportsStore],
  templateUrl: './reports.page.html',
  styleUrl: './reports.page.scss',
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class ReportsPage {
  readonly store = inject(ReportsStore);
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);
  private readonly locale = inject(LOCALE_ID);

  readonly periodLabel = computed(() => this.describe(this.store.range().from, this.store.range().to));

  readonly chartUnit = computed(() => {
    const granularity = this.store.report()?.granularity ?? 'Day';
    return { Day: 'day', Week: 'week', Month: 'month' }[granularity];
  });

  readonly maxBoxRevenue = computed(() => Math.max(1, ...(this.store.report()?.byBox ?? []).map((b) => b.revenue)));
  readonly maxSweetQuantity = computed(() =>
    Math.max(1, ...(this.store.report()?.topSweets ?? []).map((s) => s.quantity))
  );
  readonly hasSales = computed(() => (this.store.report()?.totals.orders ?? 0) > 0);

  constructor() {
    // A shared link (?from=…&to=…&basis=…) opens the same report.
    const params = this.route.snapshot.queryParamMap;
    const from = params.get('from');
    const to = params.get('to');
    if (from && to) {
      this.store.setRange({ from, to });
    }
    if (params.get('basis') === 'Delivered') {
      this.store.setBasis('Delivered');
    }

    // …and the address bar always reflects the report on screen.
    effect(() => {
      const { range, basis } = this.store.query();
      this.router.navigate([], {
        relativeTo: this.route,
        queryParams: { from: range.from, to: range.to, basis: basis === 'Delivered' ? basis : null },
        replaceUrl: true
      });
    });
  }

  describe(from: string, to: string): string {
    return describeRange({ from, to }, (date, pattern) => formatDate(date, pattern, this.locale));
  }

  basisLabel(basis: ReportBasis): string {
    return basis === 'Delivered' ? 'Delivered' : 'Total sold';
  }

  exportCsv(): void {
    const report = this.store.report();
    if (report) {
      downloadTextFile(ordersToCsv(report.orders), `madame-ghannouchi-orders_${report.from}_${report.to}.csv`);
    }
  }
}
