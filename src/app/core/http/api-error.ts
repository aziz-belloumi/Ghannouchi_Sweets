import { HttpErrorResponse } from '@angular/common/http';

/**
 * Turns any error thrown by HttpClient into one human-readable sentence.
 * The API answers in several shapes: `{ error }`, a plain string, ASP.NET
 * validation problem details (`{ errors: { Field: [...] } }`) or an array of
 * Identity errors (`[{ description }]`).
 */
export function extractApiError(err: unknown, fallback = 'Something went wrong. Please try again.'): string {
  if (!(err instanceof HttpErrorResponse)) {
    return fallback;
  }

  if (err.status === 0 || err.status === 502 || err.status === 504) {
    return 'Cannot reach the API. Make sure the backend is running on http://localhost:5046.';
  }
  if (err.status === 403) {
    return 'Your account is not allowed to do this.';
  }

  const body: unknown = err.error;

  if (typeof body === 'string' && body.trim()) {
    return body;
  }

  if (Array.isArray(body)) {
    const messages = body
      .map((e: { description?: string }) => e?.description)
      .filter((m): m is string => Boolean(m));
    if (messages.length) {
      return messages.join(' ');
    }
  }

  if (body && typeof body === 'object') {
    const record = body as Record<string, unknown>;
    if (typeof record['error'] === 'string') {
      return record['error'];
    }
    const errors = record['errors'];
    if (errors && typeof errors === 'object') {
      const messages = Object.values(errors as Record<string, string[]>).flat();
      if (messages.length) {
        return messages.join(' ');
      }
    }
    if (typeof record['title'] === 'string') {
      return record['title'];
    }
  }

  if (err.status === 404) {
    return 'The requested record no longer exists.';
  }
  return fallback;
}
