import { Component, inject } from '@angular/core';
import { I18nService } from '../../core/services/i18n.service';

@Component({
  selector: 'app-site-footer',
  standalone: true,
  template: `
    <footer class="site-footer">
      <div class="site-footer__inner">
        <img class="site-footer__logo" src="brand/logo-light.png" alt="Madame Ghannouchi" />
        <p class="site-footer__about">{{ i18n.t('footer.about') }}</p>

        <ul class="site-footer__values">
          <li>{{ i18n.t('footer.value1') }}</li>
          <li aria-hidden="true">◆</li>
          <li>{{ i18n.t('footer.value2') }}</li>
          <li aria-hidden="true">◆</li>
          <li>{{ i18n.t('footer.value3') }}</li>
        </ul>
      </div>

      <div class="site-footer__bottom">
        <span>© {{ year }} Madame Ghannouchi</span>
        <span lang="ar" dir="rtl">حلويات تونسية تقليدية</span>
      </div>
    </footer>
  `,
  styles: `
    :host {
      display: block;
    }

    .site-footer {
      background: var(--gs-ink);
      color: var(--gs-sand);
    }

    .site-footer__inner {
      display: flex;
      flex-direction: column;
      align-items: center;
      gap: 1.25rem;
      max-width: 720px;
      margin: 0 auto;
      padding: 3.5rem 1.5rem 2.5rem;
      text-align: center;
    }

    .site-footer__logo {
      width: min(260px, 70vw);
      height: auto;
      opacity: 0.95;
    }

    .site-footer__about {
      font-family: var(--gs-font-display);
      font-size: 1.2rem;
      font-style: italic;
      line-height: 1.5;
      color: rgba(234, 225, 212, 0.82);
    }

    .site-footer__values {
      display: flex;
      flex-wrap: wrap;
      justify-content: center;
      align-items: center;
      gap: 0.9rem;
      margin: 0.5rem 0 0;
      padding: 0;
      list-style: none;
      font-size: 0.7rem;
      letter-spacing: 0.24em;
      text-transform: uppercase;

      li[aria-hidden] {
        font-size: 0.45rem;
        color: var(--gs-gold);
      }
    }

    .site-footer__bottom {
      display: flex;
      justify-content: space-between;
      flex-wrap: wrap;
      gap: 0.5rem;
      padding: 1.1rem clamp(1rem, 4vw, 3rem);
      border-top: 1px solid rgba(234, 225, 212, 0.12);
      font-size: 0.78rem;
      color: rgba(234, 225, 212, 0.55);
    }
  `
})
export class SiteFooterComponent {
  readonly i18n = inject(I18nService);
  readonly year = new Date().getFullYear();
}
