import { Observable } from 'rxjs';
import { PracticanteProfile } from '../models/practicante.model';

export interface LoginCredentials {
  readonly email: string;
  readonly password: string;
}

export interface RegisterPayload {
  readonly nombre: string;
  readonly email: string;
  readonly password: string;
}

export interface LoginResponse {
  readonly token: string;
  readonly refreshToken?: string;
  readonly practicante?: PracticanteProfile;
}

export interface ChangePasswordPayload {
  readonly passwordActual: string;
  readonly passwordNueva: string;
}

/**
 * Domain Port separating authentication use cases from HTTP/token persistence adapters.
 */
export abstract class AuthGatewayPort {
  abstract login(credentials: LoginCredentials, rememberMe?: boolean): Observable<LoginResponse>;
  abstract register(userData: RegisterPayload): Observable<LoginResponse>;
  abstract refreshSession(): Observable<LoginResponse>;
  abstract changePassword(payload: ChangePasswordPayload): Observable<LoginResponse>;
  abstract getAccessToken(): string | null;
  abstract getRefreshToken(): string | null;
  abstract isTokenExpiringSoon(bufferMs?: number): boolean;
  abstract setToken(token: string, refreshToken?: string, rememberMe?: boolean): void;
  abstract clearSession(): void;
  abstract logout(): void;
  abstract isAuthenticated(): boolean;
}
