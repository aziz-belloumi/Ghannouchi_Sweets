import { DatePipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, computed, input, output } from '@angular/core';
import { MatIconModule } from '@angular/material/icon';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { FINISH_LABELS, OrderDetail, OrderStatus, SLOT_LABELS } from '../../../core/models/api.models';
import { TndPipe } from '../../../shared/pipes/tnd.pipe';
import { ORDER_FLOW, ORDER_STATUS_META } from '../../../shared/ui/order-status';
import { EmptyStateComponent, LoadingComponent } from '../../../shared/ui/state-views.component';
import { StatusBadgeComponent } from '../../../shared/ui/status-badge.component';

/** Presentational side panel: renders one order and emits the admin's decisions. */
@Component({
  selector: 'adm-order-detail-panel',
  imports: [
    DatePipe,
    MatIconModule,
    MatProgressSpinnerModule,
    TndPipe,
    StatusBadgeComponent,
    EmptyStateComponent,
    LoadingComponent
  ],
  templateUrl: './order-detail-panel.component.html',
  styleUrl: './order-detail-panel.component.scss',
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class OrderDetailPanelComponent {
  readonly detail = input<OrderDetail | null>(null);
  readonly loading = input(false);
  readonly error = input<string | null>(null);
  readonly updatingStatus = input<OrderStatus | null>(null);

  readonly closed = output<void>();
  readonly statusChange = output<OrderStatus>();

  readonly meta = ORDER_STATUS_META;
  readonly flow = ORDER_FLOW;
  readonly slotLabels = SLOT_LABELS;
  readonly finishLabels = FINISH_LABELS;

  /** Forward move offered as the primary action (cancellation is offered separately). */
  readonly nextStatus = computed(
    () => this.detail()?.allowedTransitions.find((s) => s !== 'Cancelled') ?? null
  );
  readonly canCancel = computed(() => this.detail()?.allowedTransitions.includes('Cancelled') ?? false);

  readonly currentStep = computed(() => {
    const status = this.detail()?.status;
    return status ? this.flow.indexOf(status) : -1;
  });

  readonly pieceCount = computed(() =>
    (this.detail()?.items ?? []).reduce((sum, item) => sum + item.quantity, 0)
  );
}
