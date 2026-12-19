import { Injectable } from '@angular/core';
import { Observable, of } from 'rxjs';
import { delay } from 'rxjs/operators';
import {
  ActualizarTareaEnfoqueRequest,
  CicloActivoResponse,
  CrearTareaEnfoqueRequest,
  IniciarCicloRequest,
  TareaEnfoque,
} from '../models/tarea-enfoque.model';
import { CachedFocusGatewayBase } from './cached-focus-gateway.base';

@Injectable()
export class LocalFocusAdapter extends CachedFocusGatewayBase {
  private readonly tasksStore: TareaEnfoque[] = [];
  private activeCycle: CicloActivoResponse | null = null;

  override listTasks(): Observable<TareaEnfoque[]> {
    const cached = this.loadCachedTask();
    if (cached && !this.tasksStore.some((t) => t.id === cached.id)) {
      this.tasksStore.unshift(cached);
    }
    return of([...this.tasksStore]).pipe(delay(60));
  }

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
      completada: false,
    };

    this.tasksStore.unshift(task);
    return of(task).pipe(delay(80));
  }

  override updateTask(tareaId: string, request: ActualizarTareaEnfoqueRequest): Observable<TareaEnfoque> {
    const idx = this.tasksStore.findIndex((t) => t.id === tareaId);
    const updated: TareaEnfoque = {
      ...(idx >= 0 ? this.tasksStore[idx] : { id: tareaId, pomodorosCompletados: 0, completada: false }),
      titulo: request.titulo,
      pomodorosEstimados: request.pomodorosEstimados,
    };
    if (idx >= 0) {
      this.tasksStore[idx] = updated;
    }
    return of(updated).pipe(delay(60));
  }

  override deleteTask(tareaId: string): Observable<void> {
    const idx = this.tasksStore.findIndex((t) => t.id === tareaId);
    if (idx >= 0) {
      this.tasksStore.splice(idx, 1);
    }
    return of(void 0).pipe(delay(60));
  }

  override getActiveCycle(): Observable<CicloActivoResponse | null> {
    return of(this.activeCycle).pipe(delay(40));
  }

  override startCycle(tareaId: string, request: IniciarCicloRequest): Observable<void> {
    this.activeCycle = {
      tareaId,
      tipo: request.tipo,
      duracionMinutos: request.duracionMinutos,
      segundosRestantes: request.duracionMinutos * 60,
    };
    return of(void 0).pipe(delay(60));
  }

  override completeCycle(_tareaId: string): Observable<void> {
    this.activeCycle = null;
    return of(void 0).pipe(delay(60));
  }

  override interruptCycle(_tareaId: string): Observable<void> {
    this.activeCycle = null;
    return of(void 0).pipe(delay(60));
  }

  override completeTask(tareaId: string): Observable<TareaEnfoque | void> {
    const idx = this.tasksStore.findIndex((t) => t.id === tareaId);
    if (idx >= 0) {
      this.tasksStore[idx] = { ...this.tasksStore[idx], completada: true };
      return of(this.tasksStore[idx]).pipe(delay(60));
    }
    return of(void 0).pipe(delay(60));
  }

  override reopenTask(tareaId: string): Observable<TareaEnfoque> {
    const idx = this.tasksStore.findIndex((t) => t.id === tareaId);
    const updated: TareaEnfoque =
      idx >= 0
        ? { ...this.tasksStore[idx], completada: false }
        : { id: tareaId, titulo: 'Enfoque', pomodorosEstimados: 1, completada: false };
    if (idx >= 0) {
      this.tasksStore[idx] = updated;
    }
    return of(updated).pipe(delay(60));
  }
}
