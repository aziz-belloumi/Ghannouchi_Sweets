import { HttpClient, provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { AuthService } from '../services/auth.service';
import { authInterceptor } from './auth.interceptor';

describe('authInterceptor', () => {
  let http: HttpClient;
  let backend: HttpTestingController;

  beforeEach(() => {
    localStorage.clear();
    localStorage.setItem('gs_access_token', 'expired');
    localStorage.setItem('gs_refresh_token', 'refresh-1');
    TestBed.configureTestingModule({
      providers: [
        provideRouter([]),
        provideHttpClient(withInterceptors([authInterceptor])),
        provideHttpClientTesting()
      ]
    });
    http = TestBed.inject(HttpClient);
    backend = TestBed.inject(HttpTestingController);
  });

  const twoRequestsHitting401 = () => {
    const results: string[] = [];
    for (const url of ['/api/orders/mine', '/api/boxes']) {
      http.get(url).subscribe({ next: () => results.push('ok'), error: (e) => results.push('error ' + e.status) });
      backend.expectOne(url).flush(null, { status: 401, statusText: 'Unauthorized' });
    }
    return results;
  };

  it('renews once for concurrent requests and replays both', () => {
    const results = twoRequestsHitting401();
    const refresh = backend.match((r) => r.url.endsWith('/auth/refresh'));
    expect(refresh.length).toBe(1);
    refresh[0].flush({ accessToken: 'fresh', refreshToken: 'refresh-2', email: 'a@example.com', fullName: 'A' });

    for (const url of ['/api/orders/mine', '/api/boxes']) {
      const replay = backend.expectOne(url);
      expect(replay.request.headers.get('Authorization')).toBe('Bearer fresh');
      replay.flush({});
    }
    expect(results).toEqual(['ok', 'ok']);
    backend.verify();
  });

  it('fails every waiting request, but keeps the session, when the server cannot be reached', () => {
    const results = twoRequestsHitting401();
    backend.expectOne((r) => r.url.endsWith('/auth/refresh')).error(new ProgressEvent('error'), { status: 0 });

    expect(results).toEqual(['error 0', 'error 0']);
    expect(TestBed.inject(AuthService).refreshTokenValue()).toBe('refresh-1');
    backend.verify();
  });

  it('signs out when the API says the session is over', () => {
    const results = twoRequestsHitting401();
    backend.expectOne((r) => r.url.endsWith('/auth/refresh')).flush({ code: 'SessionExpired' }, { status: 401, statusText: 'Unauthorized' });

    expect(results).toEqual(['error 401', 'error 401']);
    expect(TestBed.inject(AuthService).refreshTokenValue()).toBeNull();
  });
});
