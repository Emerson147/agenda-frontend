import { Observable } from 'rxjs';
import {
  ActualizarTareaEnfoqueRequest,
  CicloActivoResponse,
  CrearTareaEnfoqueRequest,
  IniciarCicloRequest,
  TareaEnfoque,
} from '../models/tarea-enfoque.model';

/**
 * Domain Port separating focus task & Pomodoro lifecycle operations from HTTP or local storage adapters.
 */
export abstract class FocusGatewayPort {
  abstract loadCachedTask(): TareaEnfoque | null;
  abstract saveCachedTask(task: TareaEnfoque | null): void;
  abstract listTasks(): Observable<TareaEnfoque[]>;
  abstract createTask(request: CrearTareaEnfoqueRequest): Observable<TareaEnfoque>;
  abstract updateTask(tareaId: string, request: ActualizarTareaEnfoqueRequest): Observable<TareaEnfoque>;
  abstract deleteTask(tareaId: string): Observable<void>;
  abstract getActiveCycle(): Observable<CicloActivoResponse | null>;
  abstract startCycle(tareaId: string, request: IniciarCicloRequest): Observable<void>;
  abstract completeCycle(tareaId: string): Observable<void>;
  abstract interruptCycle(tareaId: string): Observable<void>;
  abstract completeTask(tareaId: string): Observable<TareaEnfoque | void>;
  abstract reopenTask(tareaId: string): Observable<TareaEnfoque>;
}
