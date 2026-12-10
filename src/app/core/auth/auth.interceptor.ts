import { HttpErrorResponse, HttpInterceptorFn, HttpRequest } from '@angular/common/http';
import { inject } from '@angular/core';
import { Observable, catchError, finalize, shareReplay, switchMap, tap, throwError } from 'rxjs';
import { AuthStore } from './auth.store';

const PUBLIC_AUTH_PATHS = ['/auth/login', '/auth/refresh', '/auth/logout'];

/** The refresh in progress, shared by every request that hit a 401 meanwhile. */
let refresh$: Observable<string> | null = null;

const withToken = (req: HttpRequest<unknown>, token: string) =>
  req.clone({ setHeaders: { Authorization: `Bearer ${token}` } });

/** Only the API saying the session is over ends it; a network error or a 429 does not. */
export const sessionIsOver = (error: unknown) =>
  error instanceof HttpErrorResponse && (error.status === 401 || error.status === 400);

/**
 * Attaches the access token and, when it has expired (401), refreshes it once and replays
 * the request. Requests that fail meanwhile wait for the same refresh, and fail with it.
 */
export const authInterceptor: HttpInterceptorFn = (req, next) => {
  const auth = inject(AuthStore);
  const isPublic = PUBLIC_AUTH_PATHS.some((path) => req.url.includes(path));
  const token = auth.accessToken();

  const outgoing = token && !isPublic ? withToken(req, token) : req;

  return next(outgoing).pipe(
    catchError((error: unknown) => {
      const canRefresh =
        error instanceof HttpErrorResponse &&
        error.status === 401 &&
        !isPublic &&
        Boolean(auth.session()?.refreshToken);

      if (!canRefresh) {
        return throwError(() => error);
      }

      refresh$ ??= auth.refresh().pipe(
        tap({ error: (refreshError) => sessionIsOver(refreshError) && auth.logout() }),
        finalize(() => (refresh$ = null)),
        shareReplay({ bufferSize: 1, refCount: false })
      );

      // Errors of the replayed request itself pass through untouched: they are not a reason to sign out.
      return refresh$.pipe(switchMap((fresh) => next(withToken(req, fresh))));
    })
  );
};
