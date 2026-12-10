import { TestBed } from '@angular/core/testing';
import {
  ActivatedRouteSnapshot,
  provideRouter,
  Router,
  RouterStateSnapshot,
  UrlTree
} from '@angular/router';
import { AuthGatewayPort } from '../ports/auth.gateway';
import { authGuard, guestGuard } from './auth.guard';

describe('Route Auth Guards', () => {
  let authGatewaySpy: jasmine.SpyObj<AuthGatewayPort>;
  let router: Router;
  const route = {} as ActivatedRouteSnapshot;
  const state = {} as RouterStateSnapshot;

  beforeEach(() => {
    authGatewaySpy = jasmine.createSpyObj<AuthGatewayPort>('AuthGatewayPort', [
      'login',
      'register',
      'setToken',
      'logout',
      'isAuthenticated'
    ]);

    TestBed.configureTestingModule({
      providers: [
        provideRouter([]),
        { provide: AuthGatewayPort, useValue: authGatewaySpy }
      ]
    });

    router = TestBed.inject(Router);
  });

  it('authGuard allows authenticated sessions and redirects guests to /login', () => {
    authGatewaySpy.isAuthenticated.and.returnValue(true);
    const allowed = TestBed.runInInjectionContext(() => authGuard(route, state));
    expect(allowed).toBeTrue();

    authGatewaySpy.isAuthenticated.and.returnValue(false);
    const redirected = TestBed.runInInjectionContext(() => authGuard(route, state));
    expect(redirected instanceof UrlTree).toBeTrue();
    expect(router.serializeUrl(redirected as UrlTree)).toBe('/login');
  });

  it('guestGuard allows guests and redirects authenticated sessions to dashboard', () => {
    authGatewaySpy.isAuthenticated.and.returnValue(false);
    const allowed = TestBed.runInInjectionContext(() => guestGuard(route, state));
    expect(allowed).toBeTrue();

    authGatewaySpy.isAuthenticated.and.returnValue(true);
    const redirected = TestBed.runInInjectionContext(() => guestGuard(route, state));
    expect(redirected instanceof UrlTree).toBeTrue();
    expect(router.serializeUrl(redirected as UrlTree)).toBe('/');
  });
});
