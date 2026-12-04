import { HttpClient, provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { safeReturnUrl } from '../../auth/login';
import { errorInterceptor } from '../error.interceptor';
import { authInterceptor } from './auth.interceptor';
import { AuthStore, authGuard, roleGuard } from './auth.store';
import { tokenStorage } from './token-storage';

const session = { token: 't0k3n', user: { id: 'usr_1', email: 'ada@example.com', name: 'Ada' } };

describe('optional login', () => {
  let http: HttpClient;
  let backend: HttpTestingController;

  beforeEach(() => {
    localStorage.clear();
    TestBed.configureTestingModule({
      providers: [
        provideRouter([]),
        provideHttpClient(withInterceptors([authInterceptor, errorInterceptor])),
        provideHttpClientTesting(),
      ],
    });
    http = TestBed.inject(HttpClient);
    backend = TestBed.inject(HttpTestingController);
  });

  afterEach(() => backend.verify());

  it('sends no token for guests', () => {
    http.get('/api/health').subscribe();
    expect(backend.expectOne('/api/health').request.headers.has('Authorization')).toBe(false);
  });

  it('adds the saved token to API calls only', () => {
    tokenStorage.write(session);
    http.get('/api/health').subscribe();
    http.get('https://example.com/x').subscribe();
    expect(backend.expectOne('/api/health').request.headers.get('Authorization')).toBe(
      'Bearer t0k3n',
    );
    expect(backend.expectOne('https://example.com/x').request.headers.has('Authorization')).toBe(
      false,
    );
  });

  it('logs in, saves the session and logs out', () => {
    const store = TestBed.inject(AuthStore);
    store.login('ada@example.com', 'secret-pass').subscribe();
    backend.expectOne('/api/auth/login').flush(session);
    expect(store.user()?.name).toBe('Ada');
    expect(tokenStorage.read()?.token).toBe('t0k3n');

    store.logout();
    const logout = backend.expectOne('/api/auth/logout');
    expect(logout.request.headers.get('Authorization')).toBe('Bearer t0k3n');
    logout.flush(null, { status: 204, statusText: 'No Content' });
    expect(store.loggedIn()).toBe(false);
    expect(tokenStorage.read()).toBeNull();
  });

  it('forgets a saved token the server no longer accepts', () => {
    tokenStorage.write(session);
    const store = TestBed.inject(AuthStore);
    expect(store.loggedIn()).toBe(true);
    backend
      .expectOne('/api/auth/me')
      .flush(
        { error: { code: 'UNAUTHORIZED', message: 'Please log in.' } },
        { status: 401, statusText: 'Unauthorized' },
      );
    expect(store.loggedIn()).toBe(false);
  });

  it('sends guests from history to the login page', () => {
    const result = TestBed.runInInjectionContext(() =>
      authGuard({} as never, { url: '/history' } as never),
    );
    expect(TestBed.inject(Router).serializeUrl(result as never)).toBe(
      '/login?returnUrl=%2Fhistory',
    );
  });

  it('keeps a logged-in user out of the other workspace', () => {
    tokenStorage.write({ ...session, user: { ...session.user, role: 'APPLICANT' } });
    const check = (role: 'APPLICANT' | 'RECRUITER') =>
      TestBed.runInInjectionContext(() => roleGuard(role)({} as never, {} as never));
    expect(check('APPLICANT')).toBe(true);
    expect(TestBed.inject(Router).serializeUrl(check('RECRUITER') as never)).toBe('/dashboard');
    backend.expectOne('/api/auth/me').flush({ ...session.user, role: 'APPLICANT' });
  });

  it('only returns to pages on this site after login', () => {
    expect(safeReturnUrl('/history')).toBe('/history');
    expect(safeReturnUrl('//evil.example')).toBe('/');
    expect(safeReturnUrl('https://evil.example')).toBe('/');
    expect(safeReturnUrl(undefined)).toBe('/');
  });
});
