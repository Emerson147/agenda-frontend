import { Observable } from 'rxjs';

export interface VapidKeyResponse {
  readonly enabled: boolean;
  readonly publicKey: string;
}

export interface PushSubscriptionPayload {
  readonly endpoint: string;
  readonly p256dh: string;
  readonly auth: string;
}

export abstract class PushGatewayPort {
  abstract getVapidPublicKey(): Observable<VapidKeyResponse>;
  abstract subscribe(payload: PushSubscriptionPayload): Observable<void>;
  abstract unsubscribe(endpoint: string): Observable<void>;
  abstract sendTest(): Observable<{ sent: number }>;
}
