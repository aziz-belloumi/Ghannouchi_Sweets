import { HttpErrorResponse } from '@angular/common/http';
import { extractApiError } from './api-error';

const httpError = (status: number, error: unknown) => new HttpErrorResponse({ status, error });

describe('extractApiError', () => {
  it('explains when the API is unreachable', () => {
    expect(extractApiError(httpError(0, null))).toContain('Cannot reach the API');
  });

  it('reads the { error } shape used by the controllers', () => {
    expect(extractApiError(httpError(409, { error: 'The slug is already used.' }))).toBe(
      'The slug is already used.'
    );
  });

  it('joins ASP.NET validation messages', () => {
    const body = { title: 'One or more validation errors occurred.', errors: { Slug: ['Bad slug.'], NameFr: ['Required.'] } };
    expect(extractApiError(httpError(400, body))).toBe('Bad slug. Required.');
  });

  it('joins Identity error descriptions', () => {
    expect(extractApiError(httpError(400, [{ description: 'Email taken.' }]))).toBe('Email taken.');
  });

  it('falls back for unknown errors', () => {
    expect(extractApiError(new Error('boom'), 'Fallback')).toBe('Fallback');
  });
});
