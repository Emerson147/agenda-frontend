import { inject } from '@angular/core';
import { Router, type CanActivateFn } from '@angular/router';
import { AuthGatewayPort } from '../ports/auth.gateway';

/**
 * Restricts protected routes to authenticated users, redirecting guests to /login.
 */
export const authGuard: CanActivateFn = () => {
  const authGateway = inject(AuthGatewayPort);
  const router = inject(Router);

  if (authGateway.isAuthenticated()) {
    return true;
  }

  return router.parseUrl('/login');
};

/**
 * Keeps authenticated users out of auth-only routes (/login, /register).
 */
export const guestGuard: CanActivateFn = () => {
  const authGateway = inject(AuthGatewayPort);
  const router = inject(Router);

  if (authGateway.isAuthenticated()) {
    return router.parseUrl('/');
  }

  return true;
};
