import { Injectable, computed, inject, signal } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Router } from '@angular/router';
import { Observable, tap } from 'rxjs';
import { environment } from '../../../environments/environment';
import { AuthResponse, AuthUser, GoogleConfig } from '../models/auth.models';
import { GoogleIdentityService } from './google-identity.service';

const ACCESS_TOKEN_KEY = 'gs_access_token';
const REFRESH_TOKEN_KEY = 'gs_refresh_token';
const USER_KEY = 'gs_user';

@Injectable({
  providedIn: 'root'
})
export class AuthService {
  private readonly http = inject(HttpClient);
  private readonly router = inject(Router);
  private readonly google = inject(GoogleIdentityService);
  private readonly apiUrl = `${environment.apiUrl}/auth`;

  private readonly _accessToken = signal<string | null>(this.readStorage(ACCESS_TOKEN_KEY));
  private readonly _refreshToken = signal<string | null>(this.readStorage(REFRESH_TOKEN_KEY));
  private readonly _currentUser = signal<AuthUser | null>(this.readUserStorage());

  readonly accessToken = this._accessToken.asReadonly();
  readonly refreshTokenValue = this._refreshToken.asReadonly();
  readonly currentUser = this._currentUser.asReadonly();
  readonly isAuthenticated = computed(() => Boolean(this._accessToken()));

  /** Public Google client id from the API (null when the server has none configured). */
  googleConfig(): Observable<GoogleConfig> {
    return this.http.get<GoogleConfig>(`${this.apiUrl}/google/config`);
  }

  /** Signs in with a Google ID token; the API creates the account on first use. */
  signInWithGoogle(credential: string): Observable<AuthResponse> {
    return this.http
      .post<AuthResponse>(`${this.apiUrl}/google`, { credential })
      .pipe(tap((res) => this.persistSession(res)));
  }

  refreshToken(): Observable<AuthResponse> {
    const refreshToken = this._refreshToken() ?? '';
    return this.http
      .post<AuthResponse>(`${this.apiUrl}/refresh`, { refreshToken })
      .pipe(tap((res) => this.persistSession(res)));
  }

  logout(redirect = true): void {
    // End the session on the server too, so the refresh token cannot be reused.
    const refreshToken = this._refreshToken();
    if (refreshToken) {
      this.http.post(`${this.apiUrl}/logout`, { refreshToken }).subscribe({ error: () => undefined });
    }
    this.google.forget();
    localStorage.removeItem(ACCESS_TOKEN_KEY);
    localStorage.removeItem(REFRESH_TOKEN_KEY);
    localStorage.removeItem(USER_KEY);
    this._accessToken.set(null);
    this._refreshToken.set(null);
    this._currentUser.set(null);
    if (redirect) {
      // Session expired: sign in again, then come back to the same page.
      const current = this.router.url;
      void this.router.navigate(['/auth'], {
        queryParams: current.startsWith('/auth') ? {} : { returnUrl: current }
      });
    }
  }

  private persistSession(response: AuthResponse): void {
    const user: AuthUser = {
      email: response.email,
      fullName: response.fullName
    };
    localStorage.setItem(ACCESS_TOKEN_KEY, response.accessToken);
    localStorage.setItem(REFRESH_TOKEN_KEY, response.refreshToken);
    localStorage.setItem(USER_KEY, JSON.stringify(user));

    this._accessToken.set(response.accessToken);
    this._refreshToken.set(response.refreshToken);
    this._currentUser.set(user);
  }

  private readStorage(key: string): string | null {
    try {
      return localStorage.getItem(key);
    } catch {
      return null;
    }
  }

  private readUserStorage(): AuthUser | null {
    try {
      const raw = localStorage.getItem(USER_KEY);
      return raw ? (JSON.parse(raw) as AuthUser) : null;
    } catch {
      return null;
    }
  }
}
