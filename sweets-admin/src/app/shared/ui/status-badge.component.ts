import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { OrderStatus } from '../../core/models/api.models';
import { ORDER_STATUS_META } from './order-status';

@Component({
  selector: 'adm-status-badge',
  template: `<span class="badge" [style.--c]="color()" [style.--bg]="background()">{{ label() }}</span>`,
  styles: `
    .badge {
      display: inline-flex;
      align-items: center;
      gap: 0.4rem;
      height: 24px;
      padding: 0 0.65rem;
      border-radius: 999px;
      background: var(--bg);
      color: var(--c);
      font-size: 0.74rem;
      font-weight: 500;
      white-space: nowrap;

      &::before {
        content: '';
        width: 6px;
        height: 6px;
        border-radius: 50%;
        background: currentColor;
      }
    }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class StatusBadgeComponent {
  readonly status = input.required<OrderStatus>();

  private readonly meta = computed(() => ORDER_STATUS_META[this.status()]);
  readonly label = computed(() => this.meta().label);
  readonly color = computed(() => `var(--st-${this.meta().cssVar})`);
  readonly background = computed(() => `var(--st-${this.meta().cssVar}-bg)`);
}
