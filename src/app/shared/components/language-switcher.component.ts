import { Component, inject } from '@angular/core';
import { I18nService } from '../../core/services/i18n.service';
import { Language } from '../../core/i18n/translations';

@Component({
  selector: 'app-language-switcher',
  standalone: true,
  template: `
    <div class="lang-switch" role="group" aria-label="Language selector">
      <button
        type="button"
        class="lang-btn"
        [class.lang-btn--active]="i18n.lang() === 'fr'"
        [attr.aria-pressed]="i18n.lang() === 'fr'"
        (click)="select('fr')"
      >
        FR
      </button>
      <span class="lang-sep" aria-hidden="true"></span>
      <button
        type="button"
        class="lang-btn"
        [class.lang-btn--active]="i18n.lang() === 'en'"
        [attr.aria-pressed]="i18n.lang() === 'en'"
        (click)="select('en')"
      >
        EN
      </button>
    </div>
  `,
  styles: `
    .lang-switch {
      display: inline-flex;
      align-items: center;
      gap: 0.15rem;
    }

    .lang-sep {
      width: 1px;
      height: 12px;
      background: var(--gs-line-strong);
    }

    .lang-btn {
      position: relative;
      border: none;
      background: transparent;
      padding: 0.35rem 0.55rem;
      font-family: var(--gs-font-sans);
      font-size: 0.74rem;
      font-weight: 500;
      letter-spacing: 0.18em;
      color: var(--gs-muted);
      cursor: pointer;
      transition: color 180ms ease;

      &::after {
        content: '';
        position: absolute;
        left: 0.55rem;
        right: calc(0.55rem - 0.18em);
        bottom: 0.1rem;
        height: 1px;
        background: var(--gs-ink);
        transform: scaleX(0);
        transition: transform 220ms cubic-bezier(0.22, 1, 0.36, 1);
      }

      &:hover {
        color: var(--gs-ink);
      }

      &--active {
        color: var(--gs-ink);

        &::after {
          transform: scaleX(1);
        }
      }
    }
  `
})
export class LanguageSwitcherComponent {
  readonly i18n = inject(I18nService);

  select(lang: Language): void {
    this.i18n.setLanguage(lang);
  }
}
