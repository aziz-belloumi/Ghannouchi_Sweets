import { TestBed } from '@angular/core/testing';
import { ActivatedRouteSnapshot, RouterStateSnapshot, UrlTree, provideRouter } from '@angular/router';
import { adminGuard } from './auth.guards';
import { Session } from './auth.models';

const SESSION_KEY = 'gs_admin_session';

function runGuard(url = '/orders') {
  return TestBed.runInInjectionContext(() =>
    adminGuard({} as ActivatedRouteSnapshot, { url } as RouterStateSnapshot)
  );
}

function storeSession(roles: string[]) {
  const session: Session = {
    accessToken: 'token',
    refreshToken: 'refresh',
    user: { email: 'someone@example.com', fullName: 'Someone', roles }
  };
  localStorage.setItem(SESSION_KEY, JSON.stringify(session));
}

describe('adminGuard', () => {
  beforeEach(() => {
    localStorage.clear();
    TestBed.configureTestingModule({ providers: [provideRouter([])] });
  });

  afterEach(() => localStorage.clear());

  it('lets an admin through', () => {
    storeSession(['Admin']);
    expect(runGuard()).toBe(true);
  });

  it('sends a signed-out visitor to login and remembers where they were going', () => {
    const result = runGuard('/orders') as UrlTree;
    expect(result.toString()).toBe('/login?returnUrl=%2Forders');
  });

  it('refuses a customer account', () => {
    storeSession([]);
    expect(runGuard('/dashboard')).toBeInstanceOf(UrlTree);
  });
});
