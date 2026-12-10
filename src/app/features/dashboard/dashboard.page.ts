import { DatePipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { MatIconModule } from '@angular/material/icon';
import { RouterLink } from '@angular/router';
import { AuthStore } from '../../core/auth/auth.store';
import { TndPipe } from '../../shared/pipes/tnd.pipe';
import { PageHeaderComponent } from '../../shared/ui/page-header.component';
import { EmptyStateComponent, LoadingComponent } from '../../shared/ui/state-views.component';
import { StatusBadgeComponent } from '../../shared/ui/status-badge.component';
import { DashboardStore } from './data-access/dashboard.store';
import { SLOT_LABELS } from '../../core/models/api.models';
import { RevenueChartComponent } from '../../shared/charts/revenue-chart.component';

@Component({
  selector: 'adm-dashboard-page',
  imports: [
    DatePipe,
    RouterLink,
    MatIconModule,
    TndPipe,
    PageHeaderComponent,
    StatusBadgeComponent,
    EmptyStateComponent,
    LoadingComponent,
    RevenueChartComponent
  ],
  providers: [DashboardStore],
  templateUrl: './dashboard.page.html',
  styleUrl: './dashboard.page.scss',
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class DashboardPage {
  readonly store = inject(DashboardStore);
  readonly slotLabels = SLOT_LABELS;
  private readonly auth = inject(AuthStore);

  readonly greeting = computed(() => {
    const hour = new Date().getHours();
    const part = hour < 12 ? 'Good morning' : hour < 18 ? 'Good afternoon' : 'Good evening';
    const first = this.auth.user()?.fullName.split(' ')[0];
    return first ? `${part}, ${first}` : part;
  });

  readonly today = new Date();
}
