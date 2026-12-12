import {
  HttpContextToken,
  HttpErrorResponse,
  HttpInterceptorFn,
  HttpRequest,
} from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Router } from '@angular/router';
import { Observable, catchError, finalize, map, shareReplay, switchMap, throwError } from 'rxjs';
import { environment } from '../../../environments/environment';
import { AuthGatewayPort } from '../ports/auth.gateway';
import { PracticanteProfileService } from '../services/practicante-profile.service';

const RETRIED_AFTER_REFRESH = new HttpContextToken<boolean>(() => false);
const PUBLIC_AUTH_SEGMENTS = ['/auth/login', '/auth/registro', '/auth/refresh'] as const;

/**
 * Coordinates single-flight refresh token rotation so concurrent requests share
 * one `/api/auth/refresh` call instead of colliding and invalidating rotated tokens.
 */
@Injectable({
  providedIn: 'root',
})
export class AuthRefreshCoordinator {
  private readonly authGateway = inject(AuthGatewayPort);
  private readonly profileService = inject(PracticanteProfileService);
  private readonly router = inject(Router);
  private inFlight$: Observable<string> | null = null;

  refreshAccessToken(): Observable<string> {
    if (!this.inFlight$) {
      this.inFlight$ = this.authGateway.refreshSession().pipe(
        map((response) => {
          const token = response?.token ?? this.authGateway.getAccessToken();
          if (!token) {
            throw new Error('Refresh response did not include an access token');
          }
          return token;
        }),
        catchError((error) => {
          this.authGateway.clearSession();
          this.profileService.clearProfile();
          void this.router.navigate(['/login']);
          return throwError(() => error);
        }),
        finalize(() => {
          this.inFlight$ = null;
        }),
        shareReplay(1)
      );
    }

    return this.inFlight$;
  }
}

function isApiRequest(url: string): boolean {
  return url.startsWith(environment.apiUrl);
}

function isPublicAuthRequest(url: string): boolean {
  return PUBLIC_AUTH_SEGMENTS.some((segment) => url.includes(segment));
}

function isLogoutRequest(url: string): boolean {
  return url.includes('/auth/logout');
}

function withBearer(req: HttpRequest<unknown>, token: string | null, markRetried = false): HttpRequest<unknown> {
  let nextReq = req;
  if (token && !req.headers.has('Authorization')) {
    nextReq = nextReq.clone({
      setHeaders: { Authorization: `Bearer ${token}` },
    });
  } else if (token && markRetried) {
    nextReq = nextReq.clone({
      setHeaders: { Authorization: `Bearer ${token}` },
    });
  }

  if (markRetried) {
    nextReq = nextReq.clone({
      context: nextReq.context.set(RETRIED_AFTER_REFRESH, true),
    });
  }

  return nextReq;
}

export const authInterceptor: HttpInterceptorFn = (req, next) => {
  if (!isApiRequest(req.url) || isPublicAuthRequest(req.url)) {
    return next(req);
  }

  const authGateway = inject(AuthGatewayPort);
  const coordinator = inject(AuthRefreshCoordinator);

  if (isLogoutRequest(req.url)) {
    return next(withBearer(req, authGateway.getAccessToken()));
  }

  const alreadyRetried = req.context.get(RETRIED_AFTER_REFRESH);
  const hasRefreshToken = !!authGateway.getRefreshToken();

  const sendWithRetry = (requestToSend: HttpRequest<unknown>) =>
    next(requestToSend).pipe(
      catchError((error: unknown) => {
        const isUnauthorized = error instanceof HttpErrorResponse && error.status === 401;
        if (!isUnauthorized || requestToSend.context.get(RETRIED_AFTER_REFRESH) || !authGateway.getRefreshToken()) {
          return throwError(() => error);
        }

        return coordinator
          .refreshAccessToken()
          .pipe(switchMap((freshToken) => next(withBearer(req, freshToken, true))));
      })
    );

  // Proactive silent refresh before the access token expires (60s window).
  if (!alreadyRetried && hasRefreshToken && authGateway.isTokenExpiringSoon()) {
    return coordinator.refreshAccessToken().pipe(
      switchMap((freshToken) => sendWithRetry(withBearer(req, freshToken, true)))
    );
  }

  return sendWithRetry(withBearer(req, authGateway.getAccessToken()));
};
