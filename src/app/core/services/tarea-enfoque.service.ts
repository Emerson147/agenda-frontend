import { Injectable, computed, inject, signal } from '@angular/core';
import { EMPTY, Observable, of, throwError } from 'rxjs';
import { catchError, tap } from 'rxjs/operators';
import { CicloActivoResponse, TareaEnfoque, TipoCiclo } from '../models/tarea-enfoque.model';
import { FocusGatewayPort } from '../ports/focus.gateway';
import { extractApiErrorMessage } from '../utils/api-error.util';

/**
 * Signal-based focus store delegating persistence/HTTP transport to FocusGatewayPort
 * with F5-safe active-cycle recovery, optimistic updates, and atomic rollback on error.
 */
@Injectable({
  providedIn: 'root',
})
export class TareaEnfoqueService {
  private readonly gateway = inject(FocusGatewayPort);

  private readonly tareasSignal = signal<TareaEnfoque[]>([]);
  private readonly tareaActivaSignal = signal<TareaEnfoque | null>(this.gateway.loadCachedTask());
  private readonly cicloActivoSignal = signal<CicloActivoResponse | null>(null);
  private readonly pomodoroActivoSignal = signal<boolean>(false);
  private readonly isLoadingSignal = signal<boolean>(false);
  private readonly errorSignal = signal<string | null>(null);
  private hasLoadedTasks = false;

  readonly tareas = computed(() => this.tareasSignal());
  readonly tareasPendientes = computed(() => this.tareasSignal().filter((t) => !t.completada));
  readonly tareaActiva = computed(() => this.tareaActivaSignal());
  readonly cicloActivo = computed(() => this.cicloActivoSignal());
  readonly isPomodoroActivo = computed(() => this.pomodoroActivoSignal());
  readonly isLoading = computed(() => this.isLoadingSignal());
  readonly error = computed(() => this.errorSignal());

  cargarTareas(): Observable<TareaEnfoque[]> {
    if (typeof this.gateway.listTasks !== 'function') {
      return of([]);
    }

    if (!this.hasLoadedTasks) {
      this.isLoadingSignal.set(true);
    }
    return this.gateway.listTasks().pipe(
      tap((tasks) => {
        const list = Array.isArray(tasks) ? tasks : [];
        this.tareasSignal.set(list);
        this.hasLoadedTasks = true;

        const active = this.tareaActivaSignal();
        if (active) {
          const refreshed = list.find((t) => t.id === active.id);
          if (refreshed) {
            this.tareaActivaSignal.set(refreshed);
            this.gateway.saveCachedTask(refreshed);
          }
        } else {
          const firstPending = list.find((t) => !t.completada) ?? null;
          if (firstPending) {
            this.tareaActivaSignal.set(firstPending);
            this.gateway.saveCachedTask(firstPending);
          }
        }

        this.isLoadingSignal.set(false);
      }),
      catchError(() => {
        this.isLoadingSignal.set(false);
        return EMPTY;
      })
    );
  }

  sincronizarCicloActivo(): Observable<CicloActivoResponse | null> {
    if (typeof this.gateway.getActiveCycle !== 'function') {
      return of(null);
    }

    return this.gateway.getActiveCycle().pipe(
      tap((cycle) => {
        if (!cycle || cycle.segundosRestantes <= 0) {
          this.cicloActivoSignal.set(null);
          this.pomodoroActivoSignal.set(false);
          return;
        }

        this.cicloActivoSignal.set(cycle);
        this.pomodoroActivoSignal.set(true);

        const cycleTaskId = cycle.tareaId ?? cycle.tareaEnfoqueId;
        if (cycleTaskId) {
          const found =
            this.tareasSignal().find((t) => t.id === cycleTaskId) ??
            (this.tareaActivaSignal()?.id === cycleTaskId ? this.tareaActivaSignal() : null);

          if (found) {
            this.tareaActivaSignal.set(found);
            this.gateway.saveCachedTask(found);
          } else {
            const recovered: TareaEnfoque = {
              id: cycleTaskId,
              titulo: cycle.tituloTarea ?? cycle.titulo ?? 'Sesión de enfoque en curso',
              pomodorosEstimados: 1,
              pomodorosCompletados: 0,
              completada: false,
            };
            this.tareaActivaSignal.set(recovered);
            this.gateway.saveCachedTask(recovered);
          }
        }
      }),
      catchError(() => of(null))
    );
  }

  seleccionarTarea(task: TareaEnfoque): void {
    if (this.pomodoroActivoSignal()) return;
    this.tareaActivaSignal.set(task);
    this.gateway.saveCachedTask(task);
    this.errorSignal.set(null);
  }

  crearTarea(
    practicanteId: string,
    titulo: string,
    pomodorosEstimados = 1
  ): Observable<TareaEnfoque> {
    const previousTask = this.tareaActivaSignal();
    const previousList = this.tareasSignal();
    const optimisticTask: TareaEnfoque = {
      id: `optimistic-${Date.now()}`,
      practicanteId,
      titulo,
      pomodorosEstimados,
      pomodorosCompletados: 0,
      fechaCreacion: new Date().toISOString(),
      completada: false,
    };

    this.isLoadingSignal.set(true);
    this.errorSignal.set(null);
    this.tareaActivaSignal.set(optimisticTask);
    this.tareasSignal.update((list) => [optimisticTask, ...list]);

    return this.gateway.createTask({ practicanteId, titulo, pomodorosEstimados }).pipe(
      tap((savedTask) => {
        this.tareaActivaSignal.set(savedTask);
        this.tareasSignal.update((list) => [
          savedTask,
          ...list.filter((t) => t.id !== optimisticTask.id && t.id !== savedTask.id),
        ]);
        this.gateway.saveCachedTask(savedTask);
        this.isLoadingSignal.set(false);
      }),
      catchError((err) => {
        this.tareaActivaSignal.set(previousTask);
        this.tareasSignal.set(previousList);
        this.gateway.saveCachedTask(previousTask);
        this.errorSignal.set(
          this.resolveErrorMessage(err, 'Error al registrar la intención de enfoque.')
        );
        this.isLoadingSignal.set(false);
        return throwError(() => err);
      })
    );
  }

  editarTarea(
    tareaId: string,
    titulo: string,
    pomodorosEstimados: number
  ): Observable<TareaEnfoque> {
    const previousList = this.tareasSignal();
    const previousActive = this.tareaActivaSignal();

    this.isLoadingSignal.set(true);
    this.errorSignal.set(null);

    return this.gateway.updateTask(tareaId, { titulo, pomodorosEstimados }).pipe(
      tap((updated) => {
        this.tareasSignal.update((list) => list.map((t) => (t.id === tareaId ? updated : t)));
        if (this.tareaActivaSignal()?.id === tareaId) {
          this.tareaActivaSignal.set(updated);
          this.gateway.saveCachedTask(updated);
        }
        this.isLoadingSignal.set(false);
      }),
      catchError((err) => {
        this.tareasSignal.set(previousList);
        this.tareaActivaSignal.set(previousActive);
        this.errorSignal.set(this.resolveErrorMessage(err, 'No se pudo actualizar la tarea.'));
        this.isLoadingSignal.set(false);
        return throwError(() => err);
      })
    );
  }

  iniciarCiclo(tareaId: string, duracionMinutos: number, tipo: TipoCiclo | string): Observable<void> {
    const previousActive = this.pomodoroActivoSignal();
    const previousCycle = this.cicloActivoSignal();

    this.isLoadingSignal.set(true);
    this.errorSignal.set(null);
    this.pomodoroActivoSignal.set(true);
    this.cicloActivoSignal.set({
      tareaId,
      tipo: tipo as TipoCiclo,
      duracionMinutos,
      segundosRestantes: duracionMinutos * 60,
    });

    return this.gateway.startCycle(tareaId, { duracionMinutos, tipo: tipo as TipoCiclo }).pipe(
      tap(() => {
        this.isLoadingSignal.set(false);
      }),
      catchError((err) => {
        this.pomodoroActivoSignal.set(previousActive);
        this.cicloActivoSignal.set(previousCycle);
        const fallback =
          err?.status === 409
            ? 'Ya existe un ciclo activo en otra tarea. Interrúmpelo antes de iniciar uno nuevo.'
            : 'Error iniciando el ciclo de enfoque.';
        this.errorSignal.set(this.resolveErrorMessage(err, fallback));
        this.isLoadingSignal.set(false);
        return throwError(() => err);
      })
    );
  }

  completarCiclo(tareaId: string, tipo?: TipoCiclo): Observable<void> {
    const previousTask = this.tareaActivaSignal();
    const previousList = this.tareasSignal();
    const previousActive = this.pomodoroActivoSignal();
    const previousCycle = this.cicloActivoSignal();
    const resolvedTipo: TipoCiclo = tipo ?? previousCycle?.tipo ?? 'ENFOQUE';
    const isFocusCycle = resolvedTipo === 'ENFOQUE' || resolvedTipo === 'POMODORO';

    this.isLoadingSignal.set(true);
    this.errorSignal.set(null);
    this.pomodoroActivoSignal.set(false);
    this.cicloActivoSignal.set(null);

    if (isFocusCycle && previousTask && previousTask.id === tareaId) {
      const incremented: TareaEnfoque = {
        ...previousTask,
        pomodorosCompletados: (previousTask.pomodorosCompletados || 0) + 1,
      };
      this.tareaActivaSignal.set(incremented);
      this.tareasSignal.update((list) => list.map((t) => (t.id === tareaId ? incremented : t)));
    }

    return this.gateway.completeCycle(tareaId).pipe(
      tap(() => {
        this.gateway.saveCachedTask(this.tareaActivaSignal());
        this.isLoadingSignal.set(false);
      }),
      catchError((err) => {
        this.tareaActivaSignal.set(previousTask);
        this.tareasSignal.set(previousList);
        this.pomodoroActivoSignal.set(previousActive);
        this.cicloActivoSignal.set(previousCycle);
        this.gateway.saveCachedTask(previousTask);
        const fallback =
          err?.status === 400
            ? 'El ciclo todavía no cumplió su duración mínima en el servidor.'
            : 'Error completando el ciclo de enfoque.';
        this.errorSignal.set(this.resolveErrorMessage(err, fallback));
        this.isLoadingSignal.set(false);
        return throwError(() => err);
      })
    );
  }

  interrumpirCiclo(tareaId: string): Observable<void> {
    if (typeof this.gateway.interruptCycle !== 'function') {
      this.pausarCicloLocal();
      return of(void 0);
    }

    const previousActive = this.pomodoroActivoSignal();
    const previousCycle = this.cicloActivoSignal();

    this.isLoadingSignal.set(true);
    this.errorSignal.set(null);
    this.pomodoroActivoSignal.set(false);
    this.cicloActivoSignal.set(null);

    return this.gateway.interruptCycle(tareaId).pipe(
      tap(() => {
        this.isLoadingSignal.set(false);
      }),
      catchError((err) => {
        this.pomodoroActivoSignal.set(previousActive);
        this.cicloActivoSignal.set(previousCycle);
        this.errorSignal.set(this.resolveErrorMessage(err, 'No se pudo interrumpir el ciclo activo.'));
        this.isLoadingSignal.set(false);
        return throwError(() => err);
      })
    );
  }

  completarTarea(tareaId: string): Observable<TareaEnfoque | void> {
    const previousList = this.tareasSignal();
    const previousActive = this.tareaActivaSignal();

    this.isLoadingSignal.set(true);
    this.errorSignal.set(null);

    return this.gateway.completeTask(tareaId).pipe(
      tap((serverTask) => {
        this.tareasSignal.update((list) =>
          list.map((t) =>
            t.id === tareaId ? (serverTask && 'id' in serverTask ? serverTask : { ...t, completada: true }) : t
          )
        );
        if (this.tareaActivaSignal()?.id === tareaId) {
          const nextPending = this.tareasSignal().find((t) => !t.completada && t.id !== tareaId) ?? null;
          this.tareaActivaSignal.set(nextPending);
          this.gateway.saveCachedTask(nextPending);
        }
        this.isLoadingSignal.set(false);
      }),
      catchError((err) => {
        this.tareasSignal.set(previousList);
        this.tareaActivaSignal.set(previousActive);
        this.gateway.saveCachedTask(previousActive);
        this.errorSignal.set(this.resolveErrorMessage(err, 'No se pudo completar la tarea.'));
        this.isLoadingSignal.set(false);
        return throwError(() => err);
      })
    );
  }

  reabrirTarea(tareaId: string): Observable<TareaEnfoque> {
    const previousList = this.tareasSignal();
    this.isLoadingSignal.set(true);
    this.errorSignal.set(null);

    return this.gateway.reopenTask(tareaId).pipe(
      tap((reopened) => {
        this.tareasSignal.update((list) => list.map((t) => (t.id === tareaId ? reopened : t)));
        if (!this.tareaActivaSignal()) {
          this.tareaActivaSignal.set(reopened);
          this.gateway.saveCachedTask(reopened);
        }
        this.isLoadingSignal.set(false);
      }),
      catchError((err) => {
        this.tareasSignal.set(previousList);
        this.errorSignal.set(this.resolveErrorMessage(err, 'No se pudo reabrir la tarea.'));
        this.isLoadingSignal.set(false);
        return throwError(() => err);
      })
    );
  }

  eliminarTarea(tareaId: string): Observable<void> {
    const previousList = this.tareasSignal();
    const previousActive = this.tareaActivaSignal();

    this.isLoadingSignal.set(true);
    this.errorSignal.set(null);

    return this.gateway.deleteTask(tareaId).pipe(
      tap(() => {
        const remaining = this.tareasSignal().filter((t) => t.id !== tareaId);
        this.tareasSignal.set(remaining);
        if (this.tareaActivaSignal()?.id === tareaId) {
          const nextPending = remaining.find((t) => !t.completada) ?? null;
          this.tareaActivaSignal.set(nextPending);
          this.gateway.saveCachedTask(nextPending);
        }
        this.isLoadingSignal.set(false);
      }),
      catchError((err) => {
        this.tareasSignal.set(previousList);
        this.tareaActivaSignal.set(previousActive);
        const fallback =
          err?.status === 409
            ? 'No puedes eliminar una tarea mientras tiene un ciclo activo.'
            : 'No se pudo eliminar la tarea.';
        this.errorSignal.set(this.resolveErrorMessage(err, fallback));
        this.isLoadingSignal.set(false);
        return throwError(() => err);
      })
    );
  }

  pausarCicloLocal(): void {
    this.pomodoroActivoSignal.set(false);
    this.cicloActivoSignal.set(null);
  }

  limpiarTareaActiva(): void {
    this.tareaActivaSignal.set(null);
    this.pomodoroActivoSignal.set(false);
    this.cicloActivoSignal.set(null);
    this.gateway.saveCachedTask(null);
  }

  clearError(): void {
    this.errorSignal.set(null);
  }

  private resolveErrorMessage(err: unknown, fallback: string): string {
    return extractApiErrorMessage(err, fallback, { includeErrorMessage: true });
  }
}
