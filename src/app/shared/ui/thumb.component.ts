import { ChangeDetectionStrategy, Component, computed, input, linkedSignal } from '@angular/core';

/** Product thumbnail; falls back to a monogram tile when there is no image or it fails to load. */
@Component({
  selector: 'adm-thumb',
  template: `
    @if (url() && !failed()) {
      <img [src]="url()" [alt]="name()" (error)="failed.set(true)" loading="lazy" />
    } @else {
      <span class="fallback" aria-hidden="true">{{ initial() }}</span>
    }
  `,
  styles: `
    :host {
      display: inline-grid;
      flex: none;
      width: var(--size, 40px);
      height: var(--size, 40px);
      border-radius: 10px;
      overflow: hidden;
      background: var(--gs-cream);
      border: 1px solid var(--gs-line);
    }

    img {
      width: 100%;
      height: 100%;
      object-fit: cover;
    }

    .fallback {
      display: grid;
      place-items: center;
      font-family: var(--gs-font-display);
      font-size: calc(var(--size, 40px) * 0.48);
      font-weight: 600;
      color: var(--gs-gold-deep);
      background: radial-gradient(circle at 30% 25%, #fbf6ec, var(--gs-sand));
    }
  `,
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class ThumbComponent {
  readonly name = input.required<string>();
  readonly url = input<string | null>(null);

  /** Resets whenever the URL changes, so a corrected URL gets a fresh try. */
  readonly failed = linkedSignal({ source: this.url, computation: () => false });
  readonly initial = computed(() => this.name().trim().charAt(0).toUpperCase() || '?');
}
