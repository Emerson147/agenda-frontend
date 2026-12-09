import { Observable } from 'rxjs';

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
}

/**
 * Domain Port separating authentication use cases from HTTP/token persistence adapters.
 */
export abstract class AuthGatewayPort {
  abstract login(credentials: LoginCredentials): Observable<LoginResponse>;
  abstract register(userData: RegisterPayload): Observable<LoginResponse>;
  abstract setToken(token: string): void;
  abstract logout(): void;
  abstract isAuthenticated(): boolean;
}
