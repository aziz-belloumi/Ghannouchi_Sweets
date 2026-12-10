import { formatDate } from '@angular/common';
import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  ElementRef,
  LOCALE_ID,
  afterNextRender,
  computed,
  inject,
  input,
  signal
} from '@angular/core';
import { ReportGranularity, SeriesPoint } from '../../core/models/api.models';
import { TndPipe } from '../pipes/tnd.pipe';

const PAD = { top: 22, right: 8, bottom: 26, left: 44 };
const MAX_BAR = 24;
/** Room each axis label needs, in px. */
const LABEL_SPACING = 72;

/**
 * Revenue as columns, one per day, week or month. One series, so one hue (ink) and
 * no legend; the bucket containing today is the gold accent. Only the best bucket
 * carries a value label; hover shows the exact figures and a visually hidden table
 * carries the same data for screen readers.
 */
@Component({
  selector: 'adm-revenue-chart',
  imports: [TndPipe],
  template: `
    <div class="chart" (mouseleave)="hovered.set(null)">
      <svg
        [attr.viewBox]="'0 0 ' + width() + ' ' + height()"
        role="img"
        [attr.aria-label]="ariaLabel()"
      >
        @for (tick of ticks(); track tick.value) {
          <line class="grid" [attr.x1]="pad.left" [attr.x2]="width() - pad.right" [attr.y1]="tick.y" [attr.y2]="tick.y" />
          <text class="axis" [attr.x]="pad.left - 8" [attr.y]="tick.y + 4" text-anchor="end">{{ tick.label }}</text>
        }

        @for (bar of bars(); track bar.point.start; let i = $index) {
          <!-- Full-height hit target, wider than the mark -->
          <rect
            class="hit"
            [attr.x]="bar.slotX"
            [attr.y]="pad.top"
            [attr.width]="bar.slotWidth"
            [attr.height]="plotHeight()"
            (mouseenter)="hovered.set(i)"
          />
          @if (bar.height > 0) {
            <path
              class="bar"
              [class.bar--current]="bar.isCurrent"
              [class.bar--dim]="hovered() !== null && hovered() !== i"
              [attr.d]="bar.path"
            />
          }
          @if (bar.showValue) {
            <text class="value" [attr.x]="bar.cx" [attr.y]="bar.top - 6" text-anchor="middle">{{ bar.point.revenue | tnd: 'compact' }}</text>
          }
          @if (bar.axisLabel) {
            <text class="axis" [attr.x]="bar.cx" [attr.y]="height() - 8" text-anchor="middle">{{ bar.axisLabel }}</text>
          }
        }
      </svg>

      @if (hoveredBar(); as bar) {
        <div
          class="tooltip"
          [class.tooltip--left]="bar.cx > width() * 0.8"
          [class.tooltip--right]="bar.cx < width() * 0.2"
          [style.left.%]="(bar.cx / width()) * 100"
          [style.top.%]="(bar.top / height()) * 100"
        >
          <strong>{{ bar.title }}</strong>
          <span>{{ bar.point.revenue | tnd }}</span>
          <span class="tooltip__sub">{{ bar.point.orders }} {{ bar.point.orders === 1 ? 'order' : 'orders' }}</span>
        </div>
      }

      <table class="cdk-visually-hidden">
        <caption>{{ ariaLabel() }}</caption>
        <thead><tr><th>Period</th><th>Revenue</th><th>Orders</th></tr></thead>
        <tbody>
          @for (bar of bars(); track bar.point.start) {
            <tr><td>{{ bar.title }}</td><td>{{ bar.point.revenue | tnd }}</td><td>{{ bar.point.orders }}</td></tr>
          }
        </tbody>
      </table>
    </div>
  `,
  styles: `
    :host {
      display: block;
    }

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
    }

    .bar {
      fill: var(--gs-ink);
      pointer-events: none;
      transition: opacity 120ms ease;

      &--current {
        fill: var(--gs-gold);
      }

      &--dim {
        opacity: 0.35;
      }
    }

    .tooltip {
      position: absolute;
      z-index: 2;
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

      &--left {
        transform: translate(calc(-100% + 16px), calc(-100% - 10px));
      }

      &--right {
        transform: translate(-16px, calc(-100% - 10px));
      }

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
  readonly points = input.required<SeriesPoint[]>();
  readonly granularity = input<ReportGranularity>('Day');
  readonly chartHeight = input(220);

  private readonly locale = inject(LOCALE_ID);

  constructor() {
    const host = inject<ElementRef<HTMLElement>>(ElementRef).nativeElement;
    const destroyRef = inject(DestroyRef);
    afterNextRender(() => {
      const observer = new ResizeObserver(([entry]) => {
        const w = Math.round(entry.contentRect.width);
        if (w > 0) {
          this.width.set(Math.max(260, w));
        }
      });
      observer.observe(host);
      destroyRef.onDestroy(() => observer.disconnect());
    });
  }

  /** Drawn at the element's real width so text stays 11px on every screen. */
  readonly width = signal(640);
  readonly pad = PAD;
  readonly height = computed(() => this.chartHeight());
  readonly plotHeight = computed(() => this.height() - PAD.top - PAD.bottom);
  readonly hovered = signal<number | null>(null);

  readonly ariaLabel = computed(() => {
    const unit = { Day: 'day', Week: 'week', Month: 'month' }[this.granularity()];
    return `Revenue per ${unit}`;
  });

  /** A clean axis maximum (1, 2, 2.5 or 5 × 10ⁿ) so ticks are round numbers. */
  private readonly axisMax = computed(() => {
    const max = Math.max(0, ...this.points().map((d) => d.revenue));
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
        y: PAD.top + this.plotHeight() * (1 - f),
        label: value >= 10_000 ? `${Math.round(value / 1000)}K` : Math.round(value).toLocaleString('fr-TN')
      };
    });
  });

  readonly bars = computed(() => {
    const points = this.points();
    const max = this.axisMax();
    const plotHeight = this.plotHeight();
    const plotWidth = this.width() - PAD.left - PAD.right;
    const slot = plotWidth / Math.max(1, points.length);
    const barWidth = Math.min(MAX_BAR, slot * 0.6);
    const baseline = PAD.top + plotHeight;
    const peak = Math.max(0, ...points.map((d) => d.revenue));
    const peakIndex = points.findIndex((d) => d.revenue === peak);
    const today = this.isoToday();
    // Thin the axis labels so they never collide; always keep the last one.
    const maxLabels = Math.max(2, Math.floor(plotWidth / LABEL_SPACING));
    const labelEvery = Math.max(1, Math.ceil(points.length / maxLabels));
    const spansYears = points.length > 0 && points[0].start.slice(0, 4) !== points[points.length - 1].end.slice(0, 4);

    return points.map((point, i) => {
      const height = (point.revenue / max) * plotHeight;
      const cx = PAD.left + slot * i + slot / 2;
      const x = cx - barWidth / 2;
      const top = baseline - height;
      const r = Math.min(4, height, barWidth / 2);
      // Rounded data-end (top), square at the baseline.
      const path =
        `M${x},${baseline} V${top + r} Q${x},${top} ${x + r},${top} ` +
        `H${x + barWidth - r} Q${x + barWidth},${top} ${x + barWidth},${top + r} V${baseline} Z`;

      return {
        point,
        cx,
        top,
        height,
        path,
        slotX: PAD.left + slot * i,
        slotWidth: slot,
        isCurrent: point.start <= today && today <= point.end,
        showValue: peak > 0 && i === peakIndex,
        axisLabel: (points.length - 1 - i) % labelEvery === 0 ? this.axisLabel(point, spansYears) : null,
        title: this.title(point)
      };
    });
  });

  readonly hoveredBar = computed(() => {
    const i = this.hovered();
    return i === null ? null : (this.bars()[i] ?? null);
  });

  private axisLabel(point: SeriesPoint, spansYears: boolean): string {
    if (this.granularity() === 'Month') {
      return this.format(point.start, spansYears ? 'MMM yy' : 'MMM');
    }
    return this.format(point.start, 'd MMM');
  }

  private title(point: SeriesPoint): string {
    switch (this.granularity()) {
      case 'Day':
        return this.format(point.start, 'EEE d MMM y');
      case 'Week':
        return point.start === point.end
          ? this.format(point.start, 'EEE d MMM y')
          : `${this.format(point.start, 'd MMM')} – ${this.format(point.end, 'd MMM y')}`;
      case 'Month':
        return this.format(point.start, 'MMMM y');
    }
  }

  private format(isoDate: string, pattern: string): string {
    // Parse as a local date: `new Date('2026-12-01')` would be UTC midnight.
    const [y, m, d] = isoDate.split('-').map(Number);
    return formatDate(new Date(y, m - 1, d), pattern, this.locale);
  }

  private isoToday(): string {
    const now = new Date();
    return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
  }
}
