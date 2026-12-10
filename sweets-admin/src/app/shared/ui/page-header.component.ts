import { ChangeDetectionStrategy, Component, input } from '@angular/core';

/** Title block at the top of every page; projected content becomes the action area. */
@Component({
  selector: 'adm-page-header',
  template: `
    <div class="page-header">
      <div>
        @if (eyebrow()) {
          <span class="eyebrow">{{ eyebrow() }}</span>
        }
        <h1>{{ title() }}</h1>
        @if (subtitle()) {
          <p>{{ subtitle() }}</p>
        }
      </div>
      <div class="page-header__actions">
        <ng-content />
      </div>
    </div>
  `,
  styles: `
    .page-header {
      display: flex;
      flex-wrap: wrap;
      align-items: flex-end;
      justify-content: space-between;
      gap: 1rem;
      margin-bottom: 1.5rem;
    }

    h1 {
      font-size: clamp(1.9rem, 3vw, 2.4rem);
      margin-top: 0.2rem;
    }

    p {
      margin-top: 0.35rem;
      color: var(--gs-ink-soft);
      font-weight: 300;
    }

    .page-header__actions {
      display: flex;
      flex-wrap: wrap;
      gap: 0.6rem;
    }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class PageHeaderComponent {
  readonly title = input.required<string>();
  readonly subtitle = input<string>();
  readonly eyebrow = input<string>();
}
