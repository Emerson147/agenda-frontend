import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable, map } from 'rxjs';
import { environment } from '../../../environments/environment';
import {
  ActualizarTareaEnfoqueRequest,
  CicloActivoResponse,
  CrearTareaEnfoqueRequest,
  IniciarCicloRequest,
  TareaEnfoque,
} from '../models/tarea-enfoque.model';
import { CachedFocusGatewayBase } from './cached-focus-gateway.base';

type TareaEnfoqueDto = Omit<TareaEnfoque, 'completada'> & {
  readonly completada?: boolean;
  readonly completado?: boolean;
};

function normalizeTask(dto: TareaEnfoqueDto): TareaEnfoque {
  const { completado, ...rest } = dto;
  return {
    ...rest,
    completada: Boolean(dto.completada ?? completado ?? false),
  };
}

@Injectable()
export class HttpFocusAdapter extends CachedFocusGatewayBase {
  private readonly http = inject(HttpClient);
  private readonly apiUrl = `${environment.apiUrl}/v1/tareas-enfoque`;

  override listTasks(): Observable<TareaEnfoque[]> {
    return this.http
      .get<TareaEnfoqueDto[]>(this.apiUrl)
      .pipe(map((items) => (Array.isArray(items) ? items.map(normalizeTask) : [])));
  }

  override createTask(request: CrearTareaEnfoqueRequest): Observable<TareaEnfoque> {
    return this.http
      .post<TareaEnfoqueDto>(this.apiUrl, {
        titulo: request.titulo,
        pomodorosEstimados: request.pomodorosEstimados,
      })
      .pipe(map(normalizeTask));
  }

  override updateTask(tareaId: string, request: ActualizarTareaEnfoqueRequest): Observable<TareaEnfoque> {
    return this.http
      .put<TareaEnfoqueDto>(`${this.apiUrl}/${tareaId}`, request)
      .pipe(map(normalizeTask));
  }

  override deleteTask(tareaId: string): Observable<void> {
    return this.http.delete<void>(`${this.apiUrl}/${tareaId}`);
  }

  override getActiveCycle(): Observable<CicloActivoResponse | null> {
    return this.http
      .get<CicloActivoResponse | null>(`${this.apiUrl}/ciclo-activo`, { observe: 'response' })
      .pipe(map((response) => (response.status === 204 ? null : (response.body ?? null))));
  }

  override startCycle(tareaId: string, request: IniciarCicloRequest): Observable<void> {
    return this.http.post<void>(`${this.apiUrl}/${tareaId}/iniciar-ciclo`, request);
  }

  override completeCycle(tareaId: string): Observable<void> {
    return this.http.post<void>(`${this.apiUrl}/${tareaId}/completar-ciclo`, {});
  }

  override interruptCycle(tareaId: string): Observable<void> {
    return this.http.post<void>(`${this.apiUrl}/${tareaId}/interrumpir-ciclo`, {});
  }

  override completeTask(tareaId: string): Observable<TareaEnfoque | void> {
    return this.http
      .post<TareaEnfoqueDto | null>(`${this.apiUrl}/${tareaId}/completar`, {})
      .pipe(map((res) => (res && 'id' in res ? normalizeTask(res) : undefined)));
  }
}
