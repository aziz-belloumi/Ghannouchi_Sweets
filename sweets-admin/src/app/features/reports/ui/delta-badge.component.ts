import { DecimalPipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { MatIconModule } from '@angular/material/icon';

/**
 * Change versus the previous period. Direction is carried by an arrow icon and the
 * sign, not by colour alone; colour follows "up is good".
 */
@Component({
  selector: 'adm-delta',
  imports: [DecimalPipe, MatIconModule],
  template: `
    @if (value() === null) {
      @if (emptyLabel()) {
        <span class="delta delta--none">{{ emptyLabel() }}</span>
      }
    } @else {
      <span class="delta" [class]="'delta delta--' + direction()" [attr.aria-label]="ariaLabel()">
        <mat-icon aria-hidden="true">{{ icon() }}</mat-icon>
        {{ magnitude() | number: '1.0-0' }}%
      </span>
    }
  `,
  styles: `
    :host {
      display: inline-flex;
    }

    .delta {
      display: inline-flex;
      align-items: center;
      gap: 0.15rem;
      padding: 0.12rem 0.5rem 0.12rem 0.35rem;
      border-radius: 999px;
      font-size: 0.74rem;
      font-weight: 500;
      font-variant-numeric: lining-nums tabular-nums;
      white-space: nowrap;

      .mat-icon {
        width: 15px;
        height: 15px;
        font-size: 15px;
      }
    }

    .delta--up {
      background: var(--gs-sage-soft);
      color: var(--gs-sage);
    }

    .delta--down {
      background: var(--gs-rose-soft);
      color: var(--gs-rose);
    }

    .delta--flat,
    .delta--none {
      background: var(--gs-cream);
      color: var(--gs-ink-soft);
    }

    .delta--none {
      padding-left: 0.5rem;
    }

    /* On the ink hero card */
    :host(.on-dark) {
      .delta--up {
        background: rgba(143, 184, 138, 0.16);
        color: #b5d3ae;
      }

      .delta--down {
        background: rgba(222, 132, 116, 0.16);
        color: #f0b2a6;
      }

      .delta--flat,
      .delta--none {
        background: rgba(251, 248, 243, 0.1);
        color: rgba(251, 248, 243, 0.75);
      }
    }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class DeltaBadgeComponent {
  /** Percent change, or null when the previous period had nothing to compare with. */
  readonly value = input.required<number | null>();
  readonly emptyLabel = input('No comparison');

  readonly direction = computed(() => {
    const v = this.value() ?? 0;
    return Math.abs(v) < 0.5 ? 'flat' : v > 0 ? 'up' : 'down';
  });
  readonly icon = computed(() => ({ up: 'arrow_upward', down: 'arrow_downward', flat: 'arrow_forward' })[this.direction()]);
  readonly magnitude = computed(() => Math.abs(this.value() ?? 0));
  readonly ariaLabel = computed(() => {
    const d = this.direction();
    const amount = Math.round(this.magnitude());
    return d === 'flat' ? 'Unchanged from the previous period' : `${d === 'up' ? 'Up' : 'Down'} ${amount}% from the previous period`;
  });
}
