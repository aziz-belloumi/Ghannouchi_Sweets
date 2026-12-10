import { HttpErrorResponse, HttpInterceptorFn, HttpRequest } from '@angular/common/http';
import { inject } from '@angular/core';
import { BehaviorSubject, catchError, filter, finalize, switchMap, take, throwError } from 'rxjs';
import { AuthStore } from './auth.store';

const PUBLIC_AUTH_PATHS = ['/auth/login', '/auth/refresh', '/auth/logout'];

/** Shared between concurrent requests so only one refresh call is made. */
let refreshInFlight = false;
const refreshedToken$ = new BehaviorSubject<string | null>(null);

const withToken = (req: HttpRequest<unknown>, token: string) =>
  req.clone({ setHeaders: { Authorization: `Bearer ${token}` } });

/**
 * Attaches the access token and, when it has expired (401), refreshes it once
 * and replays the request. Requests that arrive during a refresh wait for it.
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

      if (refreshInFlight) {
        return refreshedToken$.pipe(
          filter((t): t is string => t !== null),
          take(1),
          switchMap((fresh) => next(withToken(req, fresh)))
        );
      }

      refreshInFlight = true;
      refreshedToken$.next(null);

      return auth.refresh().pipe(
        switchMap((fresh) => {
          refreshedToken$.next(fresh);
          return next(withToken(req, fresh));
        }),
        catchError((refreshError) => {
          auth.logout();
          return throwError(() => refreshError);
        }),
        finalize(() => (refreshInFlight = false))
      );
    })
  );
};
