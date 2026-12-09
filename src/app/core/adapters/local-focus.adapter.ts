import { Injectable } from '@angular/core';
import { Observable, of } from 'rxjs';
import { delay } from 'rxjs/operators';
import {
  CrearTareaEnfoqueRequest,
  IniciarCicloRequest,
  TareaEnfoque
} from '../models/tarea-enfoque.model';
import { CachedFocusGatewayBase } from './cached-focus-gateway.base';

@Injectable()
export class LocalFocusAdapter extends CachedFocusGatewayBase {
  override createTask(request: CrearTareaEnfoqueRequest): Observable<TareaEnfoque> {
    const id =
      typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
        ? crypto.randomUUID()
        : `local-${Date.now()}`;

    const task: TareaEnfoque = {
      id,
      practicanteId: request.practicanteId,
      titulo: request.titulo,
      pomodorosEstimados: request.pomodorosEstimados ?? 1,
      pomodorosCompletados: 0,
      fechaCreacion: new Date().toISOString(),
      completada: false
    };

    return of(task).pipe(delay(120));
  }

  override startCycle(_tareaId: string, _request: IniciarCicloRequest): Observable<void> {
    return of(void 0).pipe(delay(80));
  }

  override completeCycle(_tareaId: string): Observable<void> {
    return of(void 0).pipe(delay(80));
  }
}
