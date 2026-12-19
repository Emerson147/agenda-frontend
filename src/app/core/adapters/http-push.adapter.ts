import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { environment } from '../../../environments/environment';
import {
  PushDeviceSubscription,
  PushGatewayPort,
  PushSubscriptionPayload,
  VapidKeyResponse,
} from '../ports/push.gateway';

@Injectable()
export class HttpPushAdapter extends PushGatewayPort {
  private readonly http = inject(HttpClient);
  private readonly baseUrl = `${environment.apiUrl}/v1/push`;

  override getVapidPublicKey(): Observable<VapidKeyResponse> {
    return this.http.get<VapidKeyResponse>(`${this.baseUrl}/vapid-public-key`);
  }

  override listSubscriptions(): Observable<PushDeviceSubscription[]> {
    return this.http.get<PushDeviceSubscription[]>(`${this.baseUrl}/subscriptions`);
  }

  override subscribe(payload: PushSubscriptionPayload): Observable<void> {
    return this.http.post<void>(`${this.baseUrl}/subscribe`, payload);
  }

  override unsubscribe(endpoint: string): Observable<void> {
    return this.http.post<void>(`${this.baseUrl}/unsubscribe`, { endpoint });
  }

  override revokeSubscription(id: string): Observable<void> {
    return this.http.delete<void>(`${this.baseUrl}/subscriptions/${id}`);
  }

  override sendTest(): Observable<{ sent: number }> {
    return this.http.post<{ sent: number }>(`${this.baseUrl}/test`, {});
  }
}
