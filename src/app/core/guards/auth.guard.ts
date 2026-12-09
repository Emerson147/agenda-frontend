import { inject } from '@angular/core';
import { Router, type CanActivateFn } from '@angular/router';
import { AuthGatewayPort } from '../ports/auth.gateway';

export const authGuard: CanActivateFn = () => {
  const authGateway = inject(AuthGatewayPort);
  const router = inject(Router);

  if (authGateway.isAuthenticated()) {
    return true;
  }

  return router.parseUrl('/login');
};
