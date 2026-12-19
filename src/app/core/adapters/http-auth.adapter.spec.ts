import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { environment } from '../../../environments/environment';
import { AuthGatewayPort } from '../ports/auth.gateway';
import { HttpAuthAdapter } from './http-auth.adapter';

function createJwtWithExp(expSeconds: number): string {
  const header = btoa(JSON.stringify({ alg: 'HS256', typ: 'JWT' }));
  const payload = btoa(JSON.stringify({ sub: 'user-1', exp: expSeconds }));
  return `${header}.${payload}.signature`;
}

describe('HttpAuthAdapter', () => {
  let adapter: AuthGatewayPort;
  let httpMock: HttpTestingController;

  beforeEach(() => {
    window.localStorage.removeItem('auth_token');
    window.localStorage.removeItem('auth_refresh_token');
    window.localStorage.removeItem('auth_token_expires_at');

    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: AuthGatewayPort, useClass: HttpAuthAdapter },
      ],
    });

    adapter = TestBed.inject(AuthGatewayPort);
    httpMock = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    httpMock.verify();
    window.localStorage.removeItem('auth_token');
    window.localStorage.removeItem('auth_refresh_token');
    window.localStorage.removeItem('auth_token_expires_at');
  });

  it('persists access and refresh tokens on login and rotates them on refreshSession', () => {
    const token1 = createJwtWithExp(Math.floor(Date.now() / 1000) + 900);
    const token2 = createJwtWithExp(Math.floor(Date.now() / 1000) + 1800);

    adapter.login({ email: 'emerson@test.com', password: 'Hunter2026!' }).subscribe();
    const loginReq = httpMock.expectOne(`${environment.apiUrl}/auth/login`);
    expect(loginReq.request.method).toBe('POST');
    loginReq.flush({ token: token1, refreshToken: 'refresh-1' });

    expect(adapter.isAuthenticated()).toBeTrue();
    expect(adapter.getAccessToken()).toBe(token1);
    expect(adapter.getRefreshToken()).toBe('refresh-1');
    expect(adapter.isTokenExpiringSoon()).toBeFalse();

    adapter.refreshSession().subscribe();
    const refreshReq = httpMock.expectOne(`${environment.apiUrl}/auth/refresh`);
    expect(refreshReq.request.body).toEqual({ refreshToken: 'refresh-1' });
    refreshReq.flush({ token: token2, refreshToken: 'refresh-2' });

    expect(adapter.getAccessToken()).toBe(token2);
    expect(adapter.getRefreshToken()).toBe('refresh-2');
  });

  it('detects JWT expiry within the proactive 60s refresh window', () => {
    const expiringToken = createJwtWithExp(Math.floor(Date.now() / 1000) + 30);
    adapter.setToken(expiringToken, 'refresh-1');

    expect(adapter.isTokenExpiringSoon(60_000)).toBeTrue();
  });

  it('clears local session immediately and calls server-side /auth/logout with captured Bearer token', () => {
    adapter.setToken('active-jwt', 'active-refresh');

    adapter.logout();

    expect(adapter.isAuthenticated()).toBeFalse();
    expect(adapter.getAccessToken()).toBeNull();
    expect(adapter.getRefreshToken()).toBeNull();

    const logoutReq = httpMock.expectOne(`${environment.apiUrl}/auth/logout`);
    expect(logoutReq.request.method).toBe('POST');
    expect(logoutReq.request.headers.get('Authorization')).toBe('Bearer active-jwt');
    logoutReq.flush(null, { status: 204, statusText: 'No Content' });
  });

  it('stores tokens in sessionStorage when rememberMe is false and preserves storage across refresh', () => {
    window.sessionStorage.removeItem('auth_token');
    window.sessionStorage.removeItem('auth_refresh_token');
    window.sessionStorage.removeItem('auth_token_expires_at');

    const token1 = createJwtWithExp(Math.floor(Date.now() / 1000) + 900);
    const token2 = createJwtWithExp(Math.floor(Date.now() / 1000) + 1800);

    adapter.login({ email: 'emerson@test.com', password: 'Hunter2026!' }, false).subscribe();
    httpMock.expectOne(`${environment.apiUrl}/auth/login`).flush({
      token: token1,
      refreshToken: 'sess-ref-1',
    });

    expect(window.localStorage.getItem('auth_token')).toBeNull();
    expect(window.sessionStorage.getItem('auth_token')).toBe(token1);
    expect(adapter.getRefreshToken()).toBe('sess-ref-1');

    adapter.refreshSession().subscribe();
    httpMock.expectOne(`${environment.apiUrl}/auth/refresh`).flush({
      token: token2,
      refreshToken: 'sess-ref-2',
    });

    expect(window.localStorage.getItem('auth_token')).toBeNull();
    expect(window.sessionStorage.getItem('auth_token')).toBe(token2);
    expect(window.sessionStorage.getItem('auth_refresh_token')).toBe('sess-ref-2');

    adapter.clearSession();
    expect(window.sessionStorage.getItem('auth_token')).toBeNull();
  });

  it('calls PATCH /auth/password and persists rotated session tokens', () => {
    const newJwt = createJwtWithExp(Math.floor(Date.now() / 1000) + 900);
    adapter.changePassword({ passwordActual: 'OldPass1!', passwordNueva: 'NewPass2@' }).subscribe();
    const req = httpMock.expectOne(`${environment.apiUrl}/auth/password`);
    expect(req.request.method).toBe('PATCH');
    expect(req.request.body).toEqual({ passwordActual: 'OldPass1!', passwordNueva: 'NewPass2@' });
    req.flush({ token: newJwt, refreshToken: 'rotated-ref' });

    expect(adapter.getAccessToken()).toBe(newJwt);
    expect(adapter.getRefreshToken()).toBe('rotated-ref');
  });
});
