import { Observable } from 'rxjs';
import {
  CrearTareaEnfoqueRequest,
  IniciarCicloRequest,
  TareaEnfoque
} from '../models/tarea-enfoque.model';

/**
 * Domain Port separating focus task & Pomodoro lifecycle operations from HTTP or local storage adapters.
 */
export abstract class FocusGatewayPort {
  abstract loadCachedTask(): TareaEnfoque | null;
  abstract saveCachedTask(task: TareaEnfoque | null): void;
  abstract createTask(request: CrearTareaEnfoqueRequest): Observable<TareaEnfoque>;
  abstract startCycle(tareaId: string, request: IniciarCicloRequest): Observable<void>;
  abstract completeCycle(tareaId: string): Observable<void>;
}
