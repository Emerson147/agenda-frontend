import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable } from 'rxjs';
import { environment } from '../../../environments/environment';
import {
  CrearTareaEnfoqueRequest,
  IniciarCicloRequest,
  TareaEnfoque
} from '../models/tarea-enfoque.model';
import { CachedFocusGatewayBase } from './cached-focus-gateway.base';

@Injectable()
export class HttpFocusAdapter extends CachedFocusGatewayBase {
  private readonly http = inject(HttpClient);
  private readonly apiUrl = `${environment.apiUrl}/v1/tareas-enfoque`;

  override createTask(request: CrearTareaEnfoqueRequest): Observable<TareaEnfoque> {
    return this.http.post<TareaEnfoque>(this.apiUrl, request);
  }

  override startCycle(tareaId: string, request: IniciarCicloRequest): Observable<void> {
    return this.http.post<void>(`${this.apiUrl}/${tareaId}/iniciar-ciclo`, request);
  }

  override completeCycle(tareaId: string): Observable<void> {
    return this.http.post<void>(`${this.apiUrl}/${tareaId}/completar-ciclo`, {});
  }
}
