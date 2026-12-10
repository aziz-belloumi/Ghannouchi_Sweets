import { ChangeDetectionStrategy, Component, effect, input, output } from '@angular/core';
import { FormControl, FormGroup, ReactiveFormsModule } from '@angular/forms';
import { MatDatepickerModule } from '@angular/material/datepicker';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { MatTooltipModule } from '@angular/material/tooltip';
import { ReportBasis } from '../../../core/models/api.models';
import { provideDayFirstDates } from '../../../shared/dates/day-first-date-adapter';
import {
  DateRange,
  PERIOD_PRESETS,
  PeriodPreset,
  isValidRange,
  parseIsoDate,
  toIsoDate
} from '../data-access/report-period';

/** Period presets, a custom date range and the "which orders count" switch. Presentational. */
@Component({
  selector: 'adm-period-picker',
  imports: [
    ReactiveFormsModule,
    MatDatepickerModule,
    MatFormFieldModule,
    MatInputModule,
    MatIconModule,
    MatTooltipModule
  ],
  providers: [provideDayFirstDates()],
  template: `
    <div class="picker">
      <div class="picker__presets chips" role="group" aria-label="Quick periods">
        @for (p of presets; track p.id) {
          <button
            type="button"
            class="chip"
            [class.is-active]="preset() === p.id"
            [attr.aria-pressed]="preset() === p.id"
            (click)="presetChange.emit(p.id)"
          >
            {{ p.label }}
          </button>
        }
      </div>

      <div class="picker__controls">
        <mat-form-field class="range-field" [class.is-custom]="preset() === null">
          <mat-label>{{ preset() === null ? 'Custom period' : 'Or pick dates' }}</mat-label>
          <mat-date-range-input [formGroup]="dates" [rangePicker]="rangePicker" [max]="today">
            <input matStartDate formControlName="start" placeholder="Start" aria-label="Start date" />
            <input matEndDate formControlName="end" placeholder="End" aria-label="End date" (dateChange)="commit()" />
          </mat-date-range-input>
          <mat-datepicker-toggle matIconSuffix [for]="rangePicker">
            <mat-icon matDatepickerToggleIcon>date_range</mat-icon>
          </mat-datepicker-toggle>
          <mat-date-range-picker #rangePicker (closed)="commit()" />
        </mat-form-field>

        <div class="segmented" role="radiogroup" aria-label="Which orders count">
          @for (option of basisOptions; track option.value) {
            <button
              type="button"
              role="radio"
              [attr.aria-checked]="basis() === option.value"
              [class.is-active]="basis() === option.value"
              [matTooltip]="option.hint"
              (click)="basisChange.emit(option.value)"
            >
              {{ option.label }}
            </button>
          }
        </div>
      </div>
    </div>
  `,
  styles: `
    .picker {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      justify-content: space-between;
      gap: 1rem 1.5rem;
    }

    .picker__controls {
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      gap: 0.75rem;
    }

    .range-field {
      width: 250px;

      &.is-custom {
        --mat-form-field-outlined-outline-color: var(--gs-gold);
      }
    }

    .segmented {
      display: inline-flex;
      padding: 3px;
      border: 1px solid var(--gs-line);
      border-radius: 999px;
      background: var(--gs-ivory);

      button {
        padding: 0.45rem 0.95rem;
        border: 0;
        border-radius: 999px;
        background: transparent;
        color: var(--gs-ink-soft);
        font: 500 0.82rem var(--gs-font-sans);
        cursor: pointer;
        transition: background 160ms ease, color 160ms ease;

        &:hover {
          color: var(--gs-ink);
        }

        &.is-active {
          background: var(--gs-ink);
          color: var(--gs-ivory);
        }

        &:focus-visible {
          outline: 2px solid var(--gs-gold);
          outline-offset: 2px;
        }
      }
    }

    @media (max-width: 640px) {
      .picker__controls,
      .range-field {
        width: 100%;
      }
    }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class PeriodPickerComponent {
  readonly range = input.required<DateRange>();
  readonly preset = input<PeriodPreset | null>(null);
  readonly basis = input.required<ReportBasis>();

  readonly rangeChange = output<DateRange>();
  readonly presetChange = output<PeriodPreset>();
  readonly basisChange = output<ReportBasis>();

  readonly presets = PERIOD_PRESETS;
  readonly today = new Date();
  readonly basisOptions: { value: ReportBasis; label: string; hint: string }[] = [
    { value: 'Booked', label: 'All sold', hint: 'Every order placed in the period, except cancelled ones' },
    { value: 'Delivered', label: 'Delivered only', hint: 'Only orders already handed to the customer' }
  ];

  readonly dates = new FormGroup({
    start: new FormControl<Date | null>(null),
    end: new FormControl<Date | null>(null)
  });

  constructor() {
    // Keep the date field in step with the period, whichever way it was chosen.
    effect(() => {
      const { from, to } = this.range();
      this.dates.setValue({ start: parseIsoDate(from), end: parseIsoDate(to) }, { emitEvent: false });
    });
  }

  commit(): void {
    const { start, end } = this.dates.getRawValue();
    if (!start || !end) {
      return;
    }
    const next = { from: toIsoDate(start), to: toIsoDate(end) };
    const current = this.range();
    if ((next.from !== current.from || next.to !== current.to) && isValidRange(next)) {
      this.rangeChange.emit(next);
    } else if (!isValidRange(next)) {
      // Out-of-bounds choice (e.g. more than three years): fall back to the current period.
      this.dates.setValue({ start: parseIsoDate(current.from), end: parseIsoDate(current.to) }, { emitEvent: false });
    }
  }
}
