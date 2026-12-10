import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';
import { MatIconModule } from '@angular/material/icon';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';

/** Centered message for empty lists and failed loads. */
@Component({
  selector: 'adm-empty-state',
  imports: [MatIconModule],
  template: `
    <div class="empty" [class.empty--error]="tone() === 'error'">
      <span class="empty__icon"><mat-icon>{{ icon() }}</mat-icon></span>
      <h3>{{ title() }}</h3>
      @if (message()) {
        <p>{{ message() }}</p>
      }
      @if (actionLabel()) {
        <button type="button" class="btn" (click)="action.emit()">{{ actionLabel() }}</button>
      }
    </div>
  `,
  styles: `
    .empty {
      display: flex;
      flex-direction: column;
      align-items: center;
      gap: 0.5rem;
      padding: 3rem 1.5rem;
      text-align: center;
    }

    .empty__icon {
      display: grid;
      place-items: center;
      width: 52px;
      height: 52px;
      margin-bottom: 0.25rem;
      border-radius: 50%;
      background: var(--gs-cream);
      color: var(--gs-gold-deep);
    }

    .empty--error .empty__icon {
      background: var(--gs-rose-soft);
      color: var(--gs-rose);
    }

    h3 {
      font-size: 1.35rem;
    }

    p {
      max-width: 42ch;
      color: var(--gs-ink-soft);
      font-weight: 300;
    }

    .btn {
      margin-top: 0.5rem;
    }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class EmptyStateComponent {
  readonly icon = input('inbox');
  readonly title = input.required<string>();
  readonly message = input<string | null>();
  readonly tone = input<'neutral' | 'error'>('neutral');
  readonly actionLabel = input<string>();
  readonly action = output<void>();
}

/** Spinner used while a page's first load is in flight. */
@Component({
  selector: 'adm-loading',
  imports: [MatProgressSpinnerModule],
  template: `<div class="loading"><mat-spinner diameter="32" /></div>`,
  styles: `
    .loading {
      display: grid;
      place-items: center;
      padding: 3.5rem 1rem;
      --mat-progress-spinner-active-indicator-color: var(--gs-ink);
    }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class LoadingComponent {}
