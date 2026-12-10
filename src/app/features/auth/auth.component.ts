import { HttpErrorResponse } from '@angular/common/http';
import { Component, DestroyRef, ElementRef, NgZone, effect, inject, signal, viewChild } from '@angular/core';
import { ActivatedRoute, Router } from '@angular/router';
import { animate, style, transition, trigger } from '@angular/animations';
import { MatIconModule } from '@angular/material/icon';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { safeReturnUrl } from '../../core/guards/auth.guard';
import { AuthService } from '../../core/services/auth.service';
import { GoogleIdentityService } from '../../core/services/google-identity.service';
import { apiErrorMessage } from '../../core/utils/api-error';
import { I18nService } from '../../core/services/i18n.service';
import { SiteFooterComponent } from '../../shared/components/site-footer.component';
import { SiteHeaderComponent } from '../../shared/components/site-header.component';

type GoogleState = 'loading' | 'ready' | 'unavailable' | 'notConfigured';

/** Sign-in and sign-up page: one Google button, which creates the account on first use. */
@Component({
  selector: 'app-auth',
  standalone: true,
  imports: [MatIconModule, MatProgressSpinnerModule, SiteHeaderComponent, SiteFooterComponent],
  templateUrl: './auth.component.html',
  styleUrl: './auth.component.scss',
  animations: [
    trigger('panelSwap', [
      transition(':enter', [
        style({ opacity: 0, transform: 'translateY(10px)' }),
        animate('260ms cubic-bezier(0.22, 1, 0.36, 1)', style({ opacity: 1, transform: 'translateY(0)' }))
      ])
    ])
  ]
})
export class AuthComponent {
  private readonly authService = inject(AuthService);
  private readonly google = inject(GoogleIdentityService);
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);
  private readonly zone = inject(NgZone);
  readonly i18n = inject(I18nService);

  /** Signature compositions shown as miniature box diagrams. */
  readonly ratios = [
    { key: 'auth.ratioPure', parts: [1] },
    { key: 'auth.ratioDuo', parts: [1, 1] },
    { key: 'auth.ratioReserve', parts: [2, 1] },
    { key: 'auth.ratioTrio', parts: [1, 1, 1] }
  ];

  readonly state = signal<GoogleState>('loading');
  readonly isSubmitting = signal(false);
  readonly errorMessage = signal<string | null>(null);

  private readonly buttonHost = viewChild.required<ElementRef<HTMLElement>>('googleButton');
  private readonly clientId = signal<string | null>(null);
  private destroyed = false;

  constructor() {
    inject(DestroyRef).onDestroy(() => (this.destroyed = true));

    this.authService.googleConfig().subscribe({
      next: ({ clientId }) => {
        if (clientId) {
          this.clientId.set(clientId);
        } else {
          this.state.set('notConfigured');
        }
      },
      error: (err) => {
        this.state.set('unavailable');
        this.errorMessage.set(this.extractErrorMessage(err));
      }
    });

    // Draw (and redraw on language change) Google's button once the client id is known.
    effect(() => {
      const clientId = this.clientId();
      const locale = this.i18n.lang();
      const host = this.buttonHost().nativeElement;
      if (!clientId) {
        return;
      }
      this.google
        .renderButton(host, clientId, locale, (credential) => this.zone.run(() => this.signIn(credential)))
        .then(() => !this.destroyed && this.state.set('ready'))
        .catch(() => !this.destroyed && this.state.set('unavailable'));
    });
  }

  private signIn(credential: string): void {
    this.isSubmitting.set(true);
    this.errorMessage.set(null);
    this.authService.signInWithGoogle(credential).subscribe({
      next: () => {
        this.isSubmitting.set(false);
        this.continue();
      },
      error: (err) => {
        this.isSubmitting.set(false);
        this.errorMessage.set(this.extractErrorMessage(err));
      }
    });
  }

  private extractErrorMessage(err: unknown): string {
    if (err instanceof HttpErrorResponse) {
      if (err.status === 0 || err.status === 502 || err.status === 504) {
        return this.i18n.t('auth.serverOffline');
      }
      // The API answers { error, code }: show the translated message for known codes.
      const translated = apiErrorMessage(err, this.i18n, '');
      if (translated) {
        return translated;
      }
    }
    return this.i18n.t('auth.authFailed');
  }

  /** Back to where the customer was going (checkout, their orders), or the builder. */
  private continue(): void {
    void this.router.navigateByUrl(safeReturnUrl(this.route.snapshot.queryParamMap.get('returnUrl')));
  }
}
