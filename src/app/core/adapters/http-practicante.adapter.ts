import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { environment } from '../../../environments/environment';
import { PracticanteProfile, UpdatePracticanteRequest } from '../models/practicante.model';
import { PracticanteGatewayPort } from '../ports/practicante.gateway';

@Injectable()
export class HttpPracticanteAdapter extends PracticanteGatewayPort {
  private readonly http = inject(HttpClient);
  private readonly apiUrl = `${environment.apiUrl}/practicantes/me`;

  override getProfile(): Observable<PracticanteProfile> {
    return this.http.get<PracticanteProfile>(this.apiUrl);
  }

  override updateProfile(payload: UpdatePracticanteRequest): Observable<PracticanteProfile> {
    return this.http.patch<PracticanteProfile>(this.apiUrl, payload);
  }
}
