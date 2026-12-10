import { HttpErrorResponse, HttpInterceptorFn, HttpRequest } from '@angular/common/http';
import { inject } from '@angular/core';
import { Observable, catchError, finalize, map, shareReplay, switchMap, tap, throwError } from 'rxjs';
import { AuthService } from '../services/auth.service';

const PUBLIC_AUTH_PATHS = ['/auth/google', '/auth/refresh', '/auth/logout'];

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
  const authService = inject(AuthService);
  const isPublicAuthCall = PUBLIC_AUTH_PATHS.some((path) => req.url.includes(path));

  const token = authService.accessToken();
  const authReq = token && !isPublicAuthCall ? withToken(req, token) : req;

  return next(authReq).pipe(
    catchError((error: unknown) => {
      const canRefresh =
        error instanceof HttpErrorResponse &&
        error.status === 401 &&
        !isPublicAuthCall &&
        Boolean(authService.refreshTokenValue());

      if (!canRefresh) {
        return throwError(() => error);
      }

      refresh$ ??= authService.refreshToken().pipe(
        map((res) => res.accessToken),
        tap({ error: (refreshError) => sessionIsOver(refreshError) && authService.logout(true) }),
        finalize(() => (refresh$ = null)),
        shareReplay({ bufferSize: 1, refCount: false })
      );

      // Errors of the replayed request itself pass through untouched: they are not a reason to sign out.
      return refresh$.pipe(switchMap((fresh) => next(withToken(req, fresh))));
    })
  );
};
