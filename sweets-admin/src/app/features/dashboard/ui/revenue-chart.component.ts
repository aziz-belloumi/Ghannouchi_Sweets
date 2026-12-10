import { DatePipe } from '@angular/common';
import { ChangeDetectionStrategy, Component, computed, input, signal } from '@angular/core';
import { DailyRevenue } from '../../../core/models/api.models';
import { TndPipe } from '../../../shared/pipes/tnd.pipe';

const WIDTH = 640;
const HEIGHT = 220;
const PAD = { top: 22, right: 8, bottom: 26, left: 44 };
const MAX_BAR = 24;

/**
 * Daily revenue as columns. One series, so one hue (ink) and no legend; today's
 * column is the accent. Hover shows the exact figures; a hidden table carries
 * the same data for screen readers.
 */
@Component({
  selector: 'adm-revenue-chart',
  imports: [DatePipe, TndPipe],
  template: `
    <div class="chart" (mouseleave)="hovered.set(null)">
      <svg
        [attr.viewBox]="'0 0 ' + width + ' ' + height"
        role="img"
        [attr.aria-label]="'Revenue per day over the last ' + days().length + ' days'"
      >
        @for (tick of ticks(); track tick.value) {
          <line class="grid" [attr.x1]="pad.left" [attr.x2]="width - pad.right" [attr.y1]="tick.y" [attr.y2]="tick.y" />
          <text class="axis" [attr.x]="pad.left - 8" [attr.y]="tick.y + 4" text-anchor="end">{{ tick.label }}</text>
        }

        @for (bar of bars(); track bar.day.date; let i = $index) {
          <!-- Full-height hit target, wider than the mark -->
          <rect
            class="hit"
            [attr.x]="bar.slotX"
            [attr.y]="pad.top"
            [attr.width]="bar.slotWidth"
            [attr.height]="plotHeight"
            (mouseenter)="hovered.set(i)"
          />
          @if (bar.height > 0) {
            <path class="bar" [class.bar--today]="bar.isToday" [class.bar--dim]="hovered() !== null && hovered() !== i" [attr.d]="bar.path" />
          }
          @if (bar.showLabel) {
            <text class="value" [attr.x]="bar.cx" [attr.y]="bar.top - 6" text-anchor="middle">{{ bar.day.revenue | tnd: 'compact' }}</text>
          }
          @if (bar.showDate) {
            <text class="axis" [attr.x]="bar.cx" [attr.y]="height - 8" text-anchor="middle">{{ bar.day.date | date: 'd MMM' }}</text>
          }
        }
      </svg>

      @if (hoveredBar(); as bar) {
        <div class="tooltip" [style.left.%]="(bar.cx / width) * 100" [style.top.%]="(bar.top / height) * 100">
          <strong>{{ bar.day.date | date: 'EEE d MMM' }}</strong>
          <span>{{ bar.day.revenue | tnd }}</span>
          <span class="tooltip__sub">{{ bar.day.orders }} {{ bar.day.orders === 1 ? 'order' : 'orders' }}</span>
        </div>
      }

      <table class="cdk-visually-hidden">
        <caption>Revenue per day</caption>
        <thead><tr><th>Date</th><th>Revenue</th><th>Orders</th></tr></thead>
        <tbody>
          @for (day of days(); track day.date) {
            <tr><td>{{ day.date }}</td><td>{{ day.revenue | tnd }}</td><td>{{ day.orders }}</td></tr>
          }
        </tbody>
      </table>
    </div>
  `,
  styles: `
    .chart {
      position: relative;
    }

    svg {
      display: block;
      width: 100%;
      height: auto;
      overflow: visible;
    }

    .grid {
      stroke: var(--gs-line);
      stroke-width: 1;
      shape-rendering: crispEdges;
    }

    .axis {
      font: 400 11px var(--gs-font-sans);
      fill: var(--gs-muted);
    }

    .value {
      font: 500 11px var(--gs-font-sans);
      fill: var(--gs-ink);
    }

    .hit {
      fill: transparent;
      cursor: default;
    }

    .bar {
      fill: var(--gs-ink);
      pointer-events: none;
      transition: opacity 120ms ease;

      &--today {
        fill: var(--gs-gold);
      }

      &--dim {
        opacity: 0.35;
      }
    }

    .tooltip {
      position: absolute;
      transform: translate(-50%, calc(-100% - 10px));
      display: flex;
      flex-direction: column;
      gap: 0.1rem;
      padding: 0.5rem 0.7rem;
      border-radius: 10px;
      background: var(--gs-ink);
      color: var(--gs-ivory);
      font-size: 0.8rem;
      white-space: nowrap;
      pointer-events: none;
      box-shadow: var(--gs-shadow);

      strong {
        font-weight: 500;
      }
    }

    .tooltip__sub {
      color: rgba(234, 225, 212, 0.7);
      font-size: 0.74rem;
    }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class RevenueChartComponent {
  readonly days = input.required<DailyRevenue[]>();

  readonly width = WIDTH;
  readonly height = HEIGHT;
  readonly pad = PAD;
  readonly plotHeight = HEIGHT - PAD.top - PAD.bottom;
  readonly hovered = signal<number | null>(null);

  /** A clean axis maximum (1, 2, 2.5 or 5 × 10ⁿ) so ticks are round numbers. */
  private readonly axisMax = computed(() => {
    const max = Math.max(0, ...this.days().map((d) => d.revenue));
    if (max === 0) {
      return 100;
    }
    const magnitude = 10 ** Math.floor(Math.log10(max));
    const step = [1, 2, 2.5, 5, 10].find((s) => s * magnitude >= max) ?? 10;
    return step * magnitude;
  });

  readonly ticks = computed(() => {
    const max = this.axisMax();
    return [0, 0.5, 1].map((f) => {
      const value = max * f;
      return {
        value,
        y: PAD.top + this.plotHeight * (1 - f),
        label: value >= 10_000 ? `${Math.round(value / 1000)}K` : Math.round(value).toLocaleString('fr-TN')
      };
    });
  });

  readonly bars = computed(() => {
    const days = this.days();
    const max = this.axisMax();
    const plotWidth = WIDTH - PAD.left - PAD.right;
    const slot = plotWidth / Math.max(1, days.length);
    const barWidth = Math.min(MAX_BAR, slot * 0.6);
    const baseline = PAD.top + this.plotHeight;
    const peak = Math.max(...days.map((d) => d.revenue));
    const today = new Date().toISOString().slice(0, 10);

    return days.map((day, i) => {
      const height = (day.revenue / max) * this.plotHeight;
      const cx = PAD.left + slot * i + slot / 2;
      const x = cx - barWidth / 2;
      const top = baseline - height;
      const r = Math.min(4, height, barWidth / 2);
      // Rounded data-end (top), square at the baseline.
      const path =
        `M${x},${baseline} V${top + r} Q${x},${top} ${x + r},${top} ` +
        `H${x + barWidth - r} Q${x + barWidth},${top} ${x + barWidth},${top + r} V${baseline} Z`;

      return {
        day,
        cx,
        top,
        height,
        path,
        slotX: PAD.left + slot * i,
        slotWidth: slot,
        isToday: day.date === today,
        // Label only the best day — never a number on every column.
        showLabel: peak > 0 && day.revenue === peak && days.findIndex((d) => d.revenue === peak) === i,
        // Every other date keeps the axis readable on narrow screens.
        showDate: (days.length - 1 - i) % 2 === 0
      };
    });
  });

  readonly hoveredBar = computed(() => {
    const i = this.hovered();
    return i === null ? null : (this.bars()[i] ?? null);
  });
}
