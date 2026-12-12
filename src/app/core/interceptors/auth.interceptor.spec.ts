import { HttpClient, provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { environment } from '../../../environments/environment';
import { HttpAuthAdapter } from '../adapters/http-auth.adapter';
import { AuthGatewayPort } from '../ports/auth.gateway';
import { PracticanteProfileService } from '../services/practicante-profile.service';
import { authInterceptor } from './auth.interceptor';

function createJwtWithExp(expSeconds: number): string {
  const header = btoa(JSON.stringify({ alg: 'HS256', typ: 'JWT' }));
  const payload = btoa(JSON.stringify({ sub: 'user-1', exp: expSeconds }));
  return `${header}.${payload}.sig`;
}

describe('authInterceptor', () => {
  let http: HttpClient;
  let httpMock: HttpTestingController;
  let authGateway: AuthGatewayPort;
  let profileService: PracticanteProfileService;
  let router: Router;

  beforeEach(() => {
    window.localStorage.removeItem('auth_token');
    window.localStorage.removeItem('auth_refresh_token');
    window.localStorage.removeItem('auth_token_expires_at');
    window.localStorage.removeItem('santuario:practicante-profile');

    TestBed.configureTestingModule({
      providers: [
        provideRouter([]),
        provideHttpClient(withInterceptors([authInterceptor])),
        provideHttpClientTesting(),
        { provide: AuthGatewayPort, useClass: HttpAuthAdapter },
      ],
    });

    http = TestBed.inject(HttpClient);
    httpMock = TestBed.inject(HttpTestingController);
    authGateway = TestBed.inject(AuthGatewayPort);
    profileService = TestBed.inject(PracticanteProfileService);
    router = TestBed.inject(Router);
  });

  afterEach(() => {
    httpMock.verify();
    window.localStorage.removeItem('auth_token');
    window.localStorage.removeItem('auth_refresh_token');
    window.localStorage.removeItem('auth_token_expires_at');
  });

  it('attaches Bearer token to protected API requests but skips public auth and third-party URLs', () => {
    const validToken = createJwtWithExp(Math.floor(Date.now() / 1000) + 900);
    authGateway.setToken(validToken, 'ref-1');

    http.get(`${environment.apiUrl}/practicantes/me`).subscribe();
    const apiReq = httpMock.expectOne(`${environment.apiUrl}/practicantes/me`);
    expect(apiReq.request.headers.get('Authorization')).toBe(`Bearer ${validToken}`);
    apiReq.flush({});

    http.post(`${environment.apiUrl}/auth/login`, {}).subscribe();
    const loginReq = httpMock.expectOne(`${environment.apiUrl}/auth/login`);
    expect(loginReq.request.headers.has('Authorization')).toBeFalse();
    loginReq.flush({});

    http.get('https://external.example.com/public').subscribe();
    const extReq = httpMock.expectOne('https://external.example.com/public');
    expect(extReq.request.headers.has('Authorization')).toBeFalse();
    extReq.flush({});
  });

  it('deduplicates concurrent 401 refresh calls via single-flight rotation and retries both requests', () => {
    const staleToken = createJwtWithExp(Math.floor(Date.now() / 1000) + 600);
    const freshToken = createJwtWithExp(Math.floor(Date.now() / 1000) + 1800);
    authGateway.setToken(staleToken, 'ref-old');

    let resultA: unknown;
    let resultB: unknown;
    http.get(`${environment.apiUrl}/v1/recordatorios`).subscribe((res) => (resultA = res));
    http.get(`${environment.apiUrl}/v1/rutinas`).subscribe((res) => (resultB = res));

    const reqA = httpMock.expectOne(`${environment.apiUrl}/v1/recordatorios`);
    const reqB = httpMock.expectOne(`${environment.apiUrl}/v1/rutinas`);
    reqA.flush({ message: 'Expired' }, { status: 401, statusText: 'Unauthorized' });
    reqB.flush({ message: 'Expired' }, { status: 401, statusText: 'Unauthorized' });

    // Exactly ONE refresh call should be dispatched for both concurrent 401 responses.
    const refreshReq = httpMock.expectOne(`${environment.apiUrl}/auth/refresh`);
    expect(refreshReq.request.body).toEqual({ refreshToken: 'ref-old' });
    refreshReq.flush({ token: freshToken, refreshToken: 'ref-new' });

    const retryA = httpMock.expectOne(`${environment.apiUrl}/v1/recordatorios`);
    const retryB = httpMock.expectOne(`${environment.apiUrl}/v1/rutinas`);
    expect(retryA.request.headers.get('Authorization')).toBe(`Bearer ${freshToken}`);
    expect(retryB.request.headers.get('Authorization')).toBe(`Bearer ${freshToken}`);
    retryA.flush(['rec-1']);
    retryB.flush(['rut-1']);

    expect(resultA).toEqual(['rec-1']);
    expect(resultB).toEqual(['rut-1']);
    expect(authGateway.getRefreshToken()).toBe('ref-new');
  });

  it('proactively refreshes expiring tokens before sending protected requests', () => {
    const expiringToken = createJwtWithExp(Math.floor(Date.now() / 1000) + 20);
    const freshToken = createJwtWithExp(Math.floor(Date.now() / 1000) + 1800);
    authGateway.setToken(expiringToken, 'ref-1');

    let profileRes: unknown;
    http.get(`${environment.apiUrl}/practicantes/me`).subscribe((res) => (profileRes = res));

    const refreshReq = httpMock.expectOne(`${environment.apiUrl}/auth/refresh`);
    refreshReq.flush({ token: freshToken, refreshToken: 'ref-2' });

    const meReq = httpMock.expectOne(`${environment.apiUrl}/practicantes/me`);
    expect(meReq.request.headers.get('Authorization')).toBe(`Bearer ${freshToken}`);
    meReq.flush({ nombre: 'Emerson' });

    expect(profileRes).toEqual({ nombre: 'Emerson' });
  });

  it('clears session, clears profile, and redirects to /login when refresh fails', () => {
    const staleToken = createJwtWithExp(Math.floor(Date.now() / 1000) + 600);
    authGateway.setToken(staleToken, 'revoked-refresh');
    const clearProfileSpy = spyOn(profileService, 'clearProfile');
    const navSpy = spyOn(router, 'navigate').and.resolveTo(true);

    let receivedError = false;
    http.get(`${environment.apiUrl}/practicantes/me`).subscribe({
      error: () => {
        receivedError = true;
      },
    });

    const req = httpMock.expectOne(`${environment.apiUrl}/practicantes/me`);
    req.flush({}, { status: 401, statusText: 'Unauthorized' });

    const refreshReq = httpMock.expectOne(`${environment.apiUrl}/auth/refresh`);
    refreshReq.flush({}, { status: 401, statusText: 'Unauthorized' });

    expect(receivedError).toBeTrue();
    expect(authGateway.isAuthenticated()).toBeFalse();
    expect(clearProfileSpy).toHaveBeenCalled();
    expect(navSpy).toHaveBeenCalledWith(['/login']);
  });
});
