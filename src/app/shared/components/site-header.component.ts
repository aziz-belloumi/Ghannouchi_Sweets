import { Component, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { MatIconModule } from '@angular/material/icon';
import { MatTooltipModule } from '@angular/material/tooltip';
import { AuthService } from '../../core/services/auth.service';
import { I18nService } from '../../core/services/i18n.service';
import { LanguageSwitcherComponent } from './language-switcher.component';

@Component({
  selector: 'app-site-header',
  standalone: true,
  imports: [RouterLink, MatIconModule, MatTooltipModule, LanguageSwitcherComponent],
  template: `
    <div class="announce">
      <span class="announce__hide-sm">{{ i18n.t('heritage.maison') }}</span>
      <span class="announce__sep announce__hide-sm" aria-hidden="true">◆</span>
      <span>{{ i18n.t('heritage.tagline') }}</span>
      <span class="announce__sep announce__hide-sm" aria-hidden="true">◆</span>
      <span class="announce__hide-sm">{{ i18n.t('heritage.craft') }}</span>
    </div>

    <header class="site-header">
      <div class="site-header__side">
        <app-language-switcher />
      </div>

      <a class="site-header__logo" routerLink="/" [attr.aria-label]="i18n.t('heritage.maison')">
        <img src="brand/logo-dark.png" alt="Madame Ghannouchi — Pâtisserie Tunisienne" />
      </a>

      <div class="site-header__side site-header__side--end">
        @if (auth.currentUser(); as user) {
          <div class="user-chip">
            <span class="user-chip__avatar">{{ (user.fullName || user.email).charAt(0).toUpperCase() }}</span>
            <span class="user-chip__meta">
              <span class="user-chip__hello">{{ i18n.t('builder.hello') }}</span>
              <span class="user-chip__name">{{ user.fullName || i18n.t('builder.guest') }}</span>
            </span>
          </div>
          <button
            type="button"
            class="icon-btn"
            (click)="auth.logout(true)"
            [matTooltip]="i18n.t('builder.signOut')"
            [attr.aria-label]="i18n.t('builder.signOut')"
          >
            <mat-icon>logout</mat-icon>
          </button>
        }
      </div>
    </header>
  `,
  styles: `
    :host {
      display: block;
      position: sticky;
      top: 0;
      z-index: 50;
    }

    .announce {
      display: flex;
      justify-content: center;
      align-items: center;
      gap: 0.9rem;
      padding: 0.55rem 1rem;
      background: var(--gs-ink);
      color: var(--gs-sand);
      font-size: 0.68rem;
      font-weight: 400;
      letter-spacing: 0.26em;
      text-transform: uppercase;
      text-align: center;
    }

    .announce__sep {
      font-size: 0.45rem;
      color: var(--gs-gold);
    }

    .site-header {
      display: grid;
      grid-template-columns: 1fr auto 1fr;
      align-items: center;
      gap: 1rem;
      padding: 0.7rem clamp(1rem, 4vw, 3rem);
      background: rgba(251, 248, 243, 0.86);
      backdrop-filter: saturate(160%) blur(14px);
      -webkit-backdrop-filter: saturate(160%) blur(14px);
      border-bottom: 1px solid var(--gs-line);
    }

    .site-header__side {
      display: flex;
      align-items: center;
      gap: 0.75rem;
      min-width: 0;

      &--end {
        justify-content: flex-end;
      }
    }

    .site-header__logo {
      display: block;
      line-height: 0;

      img {
        height: 58px;
        width: auto;
        transition: opacity 200ms ease;
      }

      &:hover img {
        opacity: 0.78;
      }
    }

    .user-chip {
      display: flex;
      align-items: center;
      gap: 0.6rem;
      min-width: 0;
    }

    .user-chip__avatar {
      flex: none;
      display: grid;
      place-items: center;
      width: 36px;
      height: 36px;
      border-radius: 50%;
      background: var(--gs-cream);
      border: 1px solid var(--gs-line-strong);
      font-family: var(--gs-font-display);
      font-size: 1.15rem;
      font-weight: 600;
      color: var(--gs-ink);
    }

    .user-chip__meta {
      display: flex;
      flex-direction: column;
      line-height: 1.2;
      min-width: 0;
    }

    .user-chip__hello {
      font-size: 0.66rem;
      letter-spacing: 0.16em;
      text-transform: uppercase;
      color: var(--gs-muted);
    }

    .user-chip__name {
      font-size: 0.88rem;
      font-weight: 500;
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
      max-width: 160px;
    }

    .icon-btn {
      display: grid;
      place-items: center;
      width: 40px;
      height: 40px;
      border-radius: 50%;
      border: 1px solid var(--gs-line-strong);
      background: transparent;
      color: var(--gs-ink);
      cursor: pointer;
      transition: background 200ms ease, color 200ms ease, border-color 200ms ease;

      .mat-icon {
        font-size: 19px;
        width: 19px;
        height: 19px;
      }

      &:hover {
        background: var(--gs-ink);
        border-color: var(--gs-ink);
        color: var(--gs-ivory);
      }
    }

    @media (max-width: 720px) {
      .announce__hide-sm,
      .user-chip__meta {
        display: none;
      }

      .site-header__logo img {
        height: 44px;
      }
    }
  `
})
export class SiteHeaderComponent {
  readonly auth = inject(AuthService);
  readonly i18n = inject(I18nService);
}
