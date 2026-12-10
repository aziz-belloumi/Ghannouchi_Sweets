import { Injectable } from '@angular/core';

/** The parts of Google Identity Services (accounts.google.com/gsi/client) this app uses. */
interface GoogleAccountsId {
  initialize(config: {
    client_id: string;
    callback: (response: { credential: string }) => void;
    ux_mode?: 'popup' | 'redirect';
    auto_select?: boolean;
    cancel_on_tap_outside?: boolean;
    use_fedcm_for_button?: boolean;
  }): void;
  renderButton(parent: HTMLElement, options: Record<string, string | number>): void;
  disableAutoSelect(): void;
}

declare global {
  interface Window {
    google?: { accounts: { id: GoogleAccountsId } };
  }
}

const SCRIPT_URL = 'https://accounts.google.com/gsi/client';

/** Loads Google's sign-in script once and exposes its button. */
@Injectable({ providedIn: 'root' })
export class GoogleIdentityService {
  private loading?: Promise<GoogleAccountsId>;
  private initializedFor?: string;
  private onCredential?: (credential: string) => void;

  load(): Promise<GoogleAccountsId> {
    if (window.google?.accounts?.id) {
      return Promise.resolve(window.google.accounts.id);
    }
    this.loading ??= new Promise<GoogleAccountsId>((resolve, reject) => {
      const script = document.createElement('script');
      script.src = SCRIPT_URL;
      script.async = true;
      script.defer = true;
      script.onload = () =>
        window.google?.accounts?.id ? resolve(window.google.accounts.id) : reject(new Error('Google sign-in unavailable'));
      script.onerror = () => {
        this.loading = undefined; // allow a retry on the next visit
        script.remove();
        reject(new Error('Google sign-in unavailable'));
      };
      document.head.appendChild(script);
    });
    return this.loading;
  }

  /** Draws Google's button in `host`; `onCredential` receives the ID token after the user picks an account. */
  async renderButton(host: HTMLElement, clientId: string, locale: string, onCredential: (credential: string) => void): Promise<void> {
    const id = await this.load();
    this.onCredential = onCredential;
    if (this.initializedFor !== clientId) {
      id.initialize({
        client_id: clientId,
        callback: (response) => this.onCredential?.(response.credential),
        ux_mode: 'popup',
        auto_select: false,
        cancel_on_tap_outside: true,
        use_fedcm_for_button: true
      });
      this.initializedFor = clientId;
    }
    host.replaceChildren();
    id.renderButton(host, {
      type: 'standard',
      theme: 'outline',
      size: 'large',
      shape: 'pill',
      text: 'continue_with',
      logo_alignment: 'left',
      locale,
      // The host may still be hidden, so measure the visible box around it.
      width: Math.min(Math.max((host.parentElement?.clientWidth ?? 0) - 32, 220), 400)
    });
  }

  /** After signing out, don't sign the same Google account straight back in. */
  forget(): void {
    window.google?.accounts?.id?.disableAutoSelect();
  }
}
