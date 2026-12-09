import { DOCUMENT } from '@angular/common';
import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable, tap } from 'rxjs';
import { environment } from '../../../environments/environment';
import {
  AuthGatewayPort,
  LoginCredentials,
  LoginResponse,
  RegisterPayload
} from '../ports/auth.gateway';
import { getSafeStorage } from './storage.helper';

@Injectable()
export class HttpAuthAdapter extends AuthGatewayPort {
  private readonly TOKEN_KEY = 'auth_token';
  private readonly http = inject(HttpClient);
  private readonly document = inject(DOCUMENT);
  private readonly apiUrl = `${environment.apiUrl}/auth`;

  override login(credentials: LoginCredentials): Observable<LoginResponse> {
    return this.http.post<LoginResponse>(`${this.apiUrl}/login`, credentials).pipe(
      tap((response) => {
        if (response?.token) {
          this.setToken(response.token);
        }
      })
    );
  }

  override register(userData: RegisterPayload): Observable<LoginResponse> {
    return this.http.post<LoginResponse>(`${this.apiUrl}/registro`, userData).pipe(
      tap((response) => {
        if (response?.token) {
          this.setToken(response.token);
        }
      })
    );
  }

  override setToken(token: string): void {
    getSafeStorage(this.document)?.setItem(this.TOKEN_KEY, token);
  }

  override logout(): void {
    getSafeStorage(this.document)?.removeItem(this.TOKEN_KEY);
  }

  override isAuthenticated(): boolean {
    return !!getSafeStorage(this.document)?.getItem(this.TOKEN_KEY);
  }
}
