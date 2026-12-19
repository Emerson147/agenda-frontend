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

export interface PushDeviceSubscription {
  readonly id: string;
  readonly userAgent: string | null;
  readonly endpointHost: string;
  readonly createdAt: string | null;
}

export abstract class PushGatewayPort {
  abstract getVapidPublicKey(): Observable<VapidKeyResponse>;
  abstract listSubscriptions(): Observable<PushDeviceSubscription[]>;
  abstract subscribe(payload: PushSubscriptionPayload): Observable<void>;
  abstract unsubscribe(endpoint: string): Observable<void>;
  abstract revokeSubscription(id: string): Observable<void>;
  abstract sendTest(): Observable<{ sent: number }>;
}
