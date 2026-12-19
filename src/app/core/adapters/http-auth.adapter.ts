import { DOCUMENT } from '@angular/common';
import { HttpClient, HttpHeaders } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable, tap, throwError } from 'rxjs';
import { environment } from '../../../environments/environment';
import {
  AuthGatewayPort,
  ChangePasswordPayload,
  LoginCredentials,
  LoginResponse,
  RegisterPayload,
} from '../ports/auth.gateway';
import { getSafeStorage } from './storage.helper';

const ACCESS_TOKEN_KEY = 'auth_token';
const REFRESH_TOKEN_KEY = 'auth_refresh_token';
const TOKEN_EXPIRES_AT_KEY = 'auth_token_expires_at';
const DEFAULT_TOKEN_TTL_MS = 14 * 60 * 1000;

@Injectable()
export class HttpAuthAdapter extends AuthGatewayPort {
  private readonly http = inject(HttpClient);
  private readonly document = inject(DOCUMENT);
  private readonly apiUrl = `${environment.apiUrl}/auth`;

  override login(credentials: LoginCredentials, rememberMe = true): Observable<LoginResponse> {
    return this.http.post<LoginResponse>(`${this.apiUrl}/login`, credentials).pipe(
      tap((response) => this.persistSession(response, rememberMe))
    );
  }

  override register(userData: RegisterPayload): Observable<LoginResponse> {
    return this.http.post<LoginResponse>(`${this.apiUrl}/registro`, userData).pipe(
      tap((response) => this.persistSession(response, true))
    );
  }

  override refreshSession(): Observable<LoginResponse> {
    const refreshToken = this.getRefreshToken();
    if (!refreshToken) {
      return throwError(() => new Error('No refresh token available'));
    }

    const rememberMe = this.isPersistedInLocalStorage();
    return this.http
      .post<LoginResponse>(`${this.apiUrl}/refresh`, { refreshToken })
      .pipe(tap((response) => this.persistSession(response, rememberMe)));
  }

  override changePassword(payload: ChangePasswordPayload): Observable<LoginResponse> {
    const rememberMe = this.isPersistedInLocalStorage();
    return this.http
      .patch<LoginResponse>(`${this.apiUrl}/password`, payload)
      .pipe(tap((response) => this.persistSession(response, rememberMe)));
  }

  override getAccessToken(): string | null {
    return this.readKey(ACCESS_TOKEN_KEY);
  }

  override getRefreshToken(): string | null {
    return this.readKey(REFRESH_TOKEN_KEY);
  }

  override isTokenExpiringSoon(bufferMs = 60_000): boolean {
    const token = this.getAccessToken();
    if (!token) return false;

    const storedExp = Number(this.readKey(TOKEN_EXPIRES_AT_KEY) || 0);
    const expMs = this.decodeJwtExpiryMs(token) ?? storedExp;
    if (!expMs || !Number.isFinite(expMs)) return false;

    return Date.now() >= expMs - bufferMs;
  }

  override setToken(token: string, refreshToken?: string, rememberMe = true): void {
    const target = rememberMe ? this.getLocalStorage() : this.getSessionStorage();
    const other = rememberMe ? this.getSessionStorage() : this.getLocalStorage();

    this.clearFrom(other);
    if (!target) return;

    target.setItem(ACCESS_TOKEN_KEY, token);
    const expMs = this.decodeJwtExpiryMs(token) ?? Date.now() + DEFAULT_TOKEN_TTL_MS;
    target.setItem(TOKEN_EXPIRES_AT_KEY, String(expMs));

    if (refreshToken) {
      target.setItem(REFRESH_TOKEN_KEY, refreshToken);
    }
  }

  override clearSession(): void {
    this.clearFrom(this.getLocalStorage());
    this.clearFrom(this.getSessionStorage());
  }

  override logout(): void {
    const token = this.getAccessToken();
    this.clearSession();

    if (!token) return;

    // Best-effort server-side refresh token revocation with the captured Bearer token.
    this.http
      .post<void>(
        `${this.apiUrl}/logout`,
        {},
        { headers: new HttpHeaders({ Authorization: `Bearer ${token}` }) }
      )
      .subscribe({ error: () => {} });
  }

  override isAuthenticated(): boolean {
    return !!this.getAccessToken();
  }

  private persistSession(response: LoginResponse | null | undefined, rememberMe: boolean): void {
    if (response?.token) {
      this.setToken(response.token, response.refreshToken, rememberMe);
    }
  }

  private isPersistedInLocalStorage(): boolean {
    const local = this.getLocalStorage();
    if (local?.getItem(REFRESH_TOKEN_KEY) || local?.getItem(ACCESS_TOKEN_KEY)) {
      return true;
    }
    const session = this.getSessionStorage();
    return !(session?.getItem(REFRESH_TOKEN_KEY) || session?.getItem(ACCESS_TOKEN_KEY));
  }

  private readKey(key: string): string | null {
    return this.getLocalStorage()?.getItem(key) ?? this.getSessionStorage()?.getItem(key) ?? null;
  }

  private clearFrom(storage: Storage | null): void {
    if (!storage) return;
    storage.removeItem(ACCESS_TOKEN_KEY);
    storage.removeItem(REFRESH_TOKEN_KEY);
    storage.removeItem(TOKEN_EXPIRES_AT_KEY);
  }

  private getLocalStorage(): Storage | null {
    return getSafeStorage(this.document);
  }

  private getSessionStorage(): Storage | null {
    try {
      return this.document.defaultView?.sessionStorage ?? null;
    } catch {
      return null;
    }
  }

  private decodeJwtExpiryMs(token: string): number | null {
    const parts = token.split('.');
    if (parts.length !== 3) return null;

    try {
      const base64 = parts[1].replace(/-/g, '+').replace(/_/g, '/');
      const padded = base64.padEnd(base64.length + ((4 - (base64.length % 4)) % 4), '=');
      const payload = JSON.parse(atob(padded)) as { exp?: unknown };
      return typeof payload.exp === 'number' && Number.isFinite(payload.exp)
        ? payload.exp * 1000
        : null;
    } catch {
      return null;
    }
  }
}
