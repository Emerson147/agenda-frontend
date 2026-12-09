import { Injectable, computed, inject, signal } from '@angular/core';
import { Observable, throwError } from 'rxjs';
import { catchError, tap } from 'rxjs/operators';
import { TareaEnfoque } from '../models/tarea-enfoque.model';
import { FocusGatewayPort } from '../ports/focus.gateway';

/**
 * Signal-based focus store delegating persistence/HTTP transport to FocusGatewayPort
 * with optimistic updates and atomic snapshot rollback on error.
 */
@Injectable({
  providedIn: 'root'
})
export class TareaEnfoqueService {
  private readonly gateway = inject(FocusGatewayPort);

  private readonly tareaActivaSignal = signal<TareaEnfoque | null>(this.gateway.loadCachedTask());
  private readonly pomodoroActivoSignal = signal<boolean>(false);
  private readonly isLoadingSignal = signal<boolean>(false);
  private readonly errorSignal = signal<string | null>(null);

  readonly tareaActiva = computed(() => this.tareaActivaSignal());
  readonly isPomodoroActivo = computed(() => this.pomodoroActivoSignal());
  readonly isLoading = computed(() => this.isLoadingSignal());
  readonly error = computed(() => this.errorSignal());

  crearTarea(
    practicanteId: string,
    titulo: string,
    pomodorosEstimados: number = 1
  ): Observable<TareaEnfoque> {
    const previousTask = this.tareaActivaSignal();
    const optimisticTask: TareaEnfoque = {
      id: `optimistic-${Date.now()}`,
      practicanteId,
      titulo,
      pomodorosEstimados,
      pomodorosCompletados: 0,
      fechaCreacion: new Date().toISOString(),
      completada: false
    };

    this.isLoadingSignal.set(true);
    this.errorSignal.set(null);
    this.tareaActivaSignal.set(optimisticTask);

    return this.gateway.createTask({ practicanteId, titulo, pomodorosEstimados }).pipe(
      tap((savedTask) => {
        this.tareaActivaSignal.set(savedTask);
        this.gateway.saveCachedTask(savedTask);
        this.isLoadingSignal.set(false);
      }),
      catchError((err) => {
        this.tareaActivaSignal.set(previousTask);
        this.gateway.saveCachedTask(previousTask);
        this.errorSignal.set(err?.message || 'Error al registrar la intención de enfoque');
        this.isLoadingSignal.set(false);
        return throwError(() => err);
      })
    );
  }

  iniciarCiclo(tareaId: string, duracionMinutos: number, tipo: string): Observable<void> {
    const previousActive = this.pomodoroActivoSignal();
    this.isLoadingSignal.set(true);
    this.errorSignal.set(null);
    this.pomodoroActivoSignal.set(true);

    return this.gateway.startCycle(tareaId, { duracionMinutos, tipo }).pipe(
      tap(() => {
        this.isLoadingSignal.set(false);
      }),
      catchError((err) => {
        this.pomodoroActivoSignal.set(previousActive);
        this.errorSignal.set(err?.message || 'Error iniciando ciclo de enfoque');
        this.isLoadingSignal.set(false);
        return throwError(() => err);
      })
    );
  }

  completarCiclo(tareaId: string): Observable<void> {
    const previousTask = this.tareaActivaSignal();
    const previousActive = this.pomodoroActivoSignal();

    this.isLoadingSignal.set(true);
    this.errorSignal.set(null);
    this.pomodoroActivoSignal.set(false);

    if (previousTask) {
      this.tareaActivaSignal.set({
        ...previousTask,
        pomodorosCompletados: (previousTask.pomodorosCompletados || 0) + 1
      });
    }

    return this.gateway.completeCycle(tareaId).pipe(
      tap(() => {
        this.gateway.saveCachedTask(this.tareaActivaSignal());
        this.isLoadingSignal.set(false);
      }),
      catchError((err) => {
        this.tareaActivaSignal.set(previousTask);
        this.pomodoroActivoSignal.set(previousActive);
        this.gateway.saveCachedTask(previousTask);
        this.errorSignal.set(err?.message || 'Error completando ciclo de enfoque');
        this.isLoadingSignal.set(false);
        return throwError(() => err);
      })
    );
  }

  pausarCicloLocal(): void {
    this.pomodoroActivoSignal.set(false);
  }

  limpiarTareaActiva(): void {
    this.tareaActivaSignal.set(null);
    this.pomodoroActivoSignal.set(false);
    this.gateway.saveCachedTask(null);
  }

  clearError(): void {
    this.errorSignal.set(null);
  }
}
