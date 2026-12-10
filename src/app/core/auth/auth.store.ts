import { computed, inject } from '@angular/core';
import { Router } from '@angular/router';
import { patchState, signalStore, withComputed, withMethods, withState } from '@ngrx/signals';
import { rxMethod } from '@ngrx/signals/rxjs-interop';
import { EMPTY, Observable, catchError, map, pipe, switchMap, tap } from 'rxjs';
import { extractApiError } from '../http/api-error';
import { setError, setFulfilled, setPending, withRequestStatus } from '../state/with-request-status';
import { AuthApi } from './auth.api';
import { ADMIN_ROLE, AuthResponse, LoginRequest, Session } from './auth.models';
import { clearSession, readSession, writeSession } from './session-storage';

interface AuthState {
  session: Session | null;
}

function toSession(res: AuthResponse): Session {
  return {
    accessToken: res.accessToken,
    refreshToken: res.refreshToken,
    user: { email: res.email, fullName: res.fullName, roles: res.roles ?? [] }
  };
}

/**
 * Application-wide authentication state. The session is restored from
 * localStorage on start-up and written back on every change.
 */
export const AuthStore = signalStore(
  { providedIn: 'root' },
  withState<AuthState>(() => ({ session: readSession() })),
  withRequestStatus(),
  withComputed(({ session }) => ({
    user: computed(() => session()?.user ?? null),
    accessToken: computed(() => session()?.accessToken ?? null),
    isAuthenticated: computed(() => Boolean(session()?.accessToken)),
    isAdmin: computed(() => session()?.user.roles.includes(ADMIN_ROLE) ?? false),
    initials: computed(() => {
      const name = session()?.user.fullName || session()?.user.email || '';
      return name
        .split(/\s+/)
        .filter(Boolean)
        .slice(0, 2)
        .map((part) => part[0]!.toUpperCase())
        .join('');
    })
  })),
  withMethods((store, api = inject(AuthApi), router = inject(Router)) => {
    const startSession = (session: Session) => {
      writeSession(session);
      patchState(store, { session });
    };

    const endSession = () => {
      clearSession();
      patchState(store, { session: null, requestStatus: 'idle' });
    };

    return {
      /** Signs in, but only lets accounts with the Admin role into the back office. */
      login: rxMethod<{ credentials: LoginRequest; returnUrl: string }>(
        pipe(
          tap(() => patchState(store, setPending())),
          switchMap(({ credentials, returnUrl }) =>
            api.login(credentials).pipe(
              tap((res) => {
                if (!res.roles?.includes(ADMIN_ROLE)) {
                  patchState(store, setError('This account does not have access to the back office.'));
                  return;
                }
                startSession(toSession(res));
                patchState(store, setFulfilled());
                void router.navigateByUrl(returnUrl || '/');
              }),
              catchError((err) => {
                const message =
                  (err as { status?: number })?.status === 401
                    ? 'Incorrect email or password.'
                    : extractApiError(err);
                patchState(store, setError(message));
                return EMPTY;
              })
            )
          )
        )
      ),

      /** Exchanges the refresh token; used by the HTTP interceptor on a 401. */
      refresh(): Observable<string> {
        const refreshToken = store.session()?.refreshToken ?? '';
        return api.refresh(refreshToken).pipe(
          map((res) => {
            startSession(toSession(res));
            return res.accessToken;
          })
        );
      },

      logout(): void {
        const refreshToken = store.session()?.refreshToken;
        if (refreshToken) {
          api.logout(refreshToken).subscribe({ error: () => undefined });
        }
        endSession();
        void router.navigate(['/login']);
      },

      clearError(): void {
        patchState(store, { requestStatus: 'idle' });
      }
    };
  })
);
