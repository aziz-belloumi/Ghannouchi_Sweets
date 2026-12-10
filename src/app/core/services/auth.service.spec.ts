import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { AuthService } from './auth.service';

describe('AuthService (Google sign-in)', () => {
  beforeEach(() => {
    localStorage.clear();
    TestBed.configureTestingModule({
      providers: [provideRouter([]), provideHttpClient(), provideHttpClientTesting()]
    });
  });

  it('sends the Google credential and keeps the session it gets back', () => {
    const auth = TestBed.inject(AuthService);
    const http = TestBed.inject(HttpTestingController);

    auth.signInWithGoogle('google-id-token').subscribe();
    const req = http.expectOne((r) => r.url.endsWith('/auth/google'));
    expect(req.request.method).toBe('POST');
    expect(req.request.body).toEqual({ credential: 'google-id-token' });
    req.flush({ accessToken: 'a', refreshToken: 'r', email: 'amira@example.com', fullName: 'Amira' });

    expect(auth.isAuthenticated()).toBe(true);
    expect(auth.currentUser()).toEqual({ email: 'amira@example.com', fullName: 'Amira' });
    expect(localStorage.getItem('gs_refresh_token')).toBe('r');
    http.verify();
  });
});
