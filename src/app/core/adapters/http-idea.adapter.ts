import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { environment } from '../../../environments/environment';
import { ConvertirIdeaRequest, ConvertirIdeaResponse, Idea } from '../models/idea.model';
import { IdeaGatewayPort } from '../ports/idea.gateway';

@Injectable()
export class HttpIdeaAdapter extends IdeaGatewayPort {
  private readonly http = inject(HttpClient);
  private readonly apiUrl = `${environment.apiUrl}/ideas`;

  override listPending(): Observable<Idea[]> {
    return this.http.get<Idea[]>(`${this.apiUrl}/pendientes`);
  }

  override create(contenido: string): Observable<Idea> {
    return this.http.post<Idea>(this.apiUrl, { contenido });
  }

  override convert(ideaId: string, request: ConvertirIdeaRequest): Observable<ConvertirIdeaResponse> {
    return this.http.post<ConvertirIdeaResponse>(`${this.apiUrl}/${ideaId}/convertir`, request);
  }

  override markProcessed(ideaId: string): Observable<void> {
    return this.http.put<void>(`${this.apiUrl}/${ideaId}/procesar`, {});
  }

  override delete(ideaId: string): Observable<void> {
    return this.http.delete<void>(`${this.apiUrl}/${ideaId}`);
  }
}
