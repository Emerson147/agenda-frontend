import { Injectable, computed, inject, signal } from '@angular/core';
import { EMPTY, Observable, forkJoin, of, throwError } from 'rxjs';
import { catchError, switchMap, tap } from 'rxjs/operators';
import {
  AgendaDia,
  AgendaItem,
  FaseDia,
  Recordatorio,
  ReflexionDiaria,
  RutinaDiaria,
  TipoItemAgenda,
} from '../models/agenda.model';
import { AgendaGatewayPort } from '../ports/agenda.gateway';

export function formatLocalIsoDate(date: Date): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function shiftIsoDate(isoDate: string, deltaDays: number): string {
  const [y, m, d] = isoDate.split('-').map(Number);
  const date = new Date(y, (m || 1) - 1, (d || 1) + deltaDays);
  return formatLocalIsoDate(date);
}

/**
 * Signal-based daily planning store coordinating Agenda del día, Recordatorios,
 * Rutinas diarias (per-day progress), and Ritual de cierre through AgendaGatewayPort.
 */
@Injectable({
  providedIn: 'root',
})
export class AgendaService {
  private readonly gateway = inject(AgendaGatewayPort, { optional: true });

  private readonly selectedDateSignal = signal<string>(formatLocalIsoDate(new Date()));
  private readonly agendaSignal = signal<AgendaDia>({
    fecha: formatLocalIsoDate(new Date()),
    diaCerrado: false,
    items: [],
    reflexiones: [],
  });
  private readonly recordatoriosSignal = signal<Recordatorio[]>([]);
  private readonly rutinasSignal = signal<RutinaDiaria[]>([]);
  private readonly dailyRutinaProgressSignal = signal<Record<string, Record<string, number>>>({});
  private readonly preguntasCierreSignal = signal<string[]>([]);
  private readonly isLoadingSignal = signal<boolean>(false);
  private readonly errorSignal = signal<string | null>(null);

  readonly selectedDate = computed(() => this.selectedDateSignal());
  readonly agenda = computed(() => this.agendaSignal());
  readonly diaCerrado = computed(() => this.agendaSignal().diaCerrado);
  readonly recordatorios = computed(() => this.recordatoriosSignal());
  readonly pendingRecordatorios = computed(() =>
    this.recordatoriosSignal().filter((r) => !r.completado)
  );
  readonly completedRecordatorios = computed(() =>
    this.recordatoriosSignal().filter((r) => r.completado)
  );
  readonly rutinas = computed(() => {
    const fecha = this.selectedDateSignal();
    const localProgress = this.dailyRutinaProgressSignal()[fecha] ?? {};
    const agendaRoutineMap = new Map<string, number>();
    for (const item of this.agendaSignal().items) {
      if (item.tipo === 'RUTINA' && typeof item.seriesCompletadas === 'number') {
        agendaRoutineMap.set(item.itemId, item.seriesCompletadas);
      }
    }

    return this.rutinasSignal().map((rutina) => ({
      ...rutina,
      seriesCompletadasHoy:
        localProgress[rutina.id] ??
        agendaRoutineMap.get(rutina.id) ??
        rutina.seriesCompletadasHoy ??
        0,
    }));
  });
  readonly preguntasCierre = computed(() => this.preguntasCierreSignal());
  readonly isLoading = computed(() => this.isLoadingSignal());
  readonly error = computed(() => this.errorSignal());

  readonly itemsByPhase = computed<Record<FaseDia, AgendaItem[]>>(() => {
    const grouped: Record<FaseDia, AgendaItem[]> = {
      MANANA: [],
      TARDE: [],
      NOCHE: [],
    };
    for (const item of this.agendaSignal().items) {
      grouped[item.faseDia].push(item);
    }
    return grouped;
  });

  loadAll(fecha = this.selectedDateSignal()): Observable<void> {
    this.selectedDateSignal.set(fecha);
    if (!this.gateway) return of(void 0);

    this.isLoadingSignal.set(true);
    this.errorSignal.set(null);

    return forkJoin({
      agenda: this.gateway
        .getAgendaDia(fecha)
        .pipe(catchError(() => of<AgendaDia>({ fecha, diaCerrado: false, items: [], reflexiones: [] }))),
      recordatorios: this.gateway.listRecordatorios().pipe(catchError(() => of<Recordatorio[]>([]))),
      rutinas: this.gateway.listRutinas().pipe(catchError(() => of<RutinaDiaria[]>([]))),
    }).pipe(
      tap(({ agenda, recordatorios, rutinas }) => {
        this.agendaSignal.set(agenda);
        this.recordatoriosSignal.set(recordatorios);
        this.rutinasSignal.set(rutinas);
        this.isLoadingSignal.set(false);
      }),
      switchMap(() => of(void 0))
    );
  }

  changeDate(fecha: string): Observable<AgendaDia> {
    this.selectedDateSignal.set(fecha);
    if (!this.gateway) {
      const empty: AgendaDia = { fecha, diaCerrado: false, items: [], reflexiones: [] };
      this.agendaSignal.set(empty);
      return of(empty);
    }

    this.isLoadingSignal.set(true);
    this.errorSignal.set(null);

    return this.gateway.getAgendaDia(fecha).pipe(
      tap((agenda) => {
        this.agendaSignal.set(agenda);
        this.isLoadingSignal.set(false);
      }),
      catchError((err) => {
        this.isLoadingSignal.set(false);
        this.errorSignal.set(this.resolveErrorMessage(err, 'No se pudo cargar la agenda del día.'));
        return EMPTY;
      })
    );
  }

  createRecordatorio(rawTitle: string): Observable<Recordatorio> {
    const titulo = rawTitle.trim();
    if (!titulo || !this.gateway) return EMPTY;

    const previous = this.recordatoriosSignal();
    const optimistic: Recordatorio = {
      id: `rec-local-${Date.now()}`,
      titulo,
      completado: false,
    };
    this.recordatoriosSignal.update((list) => [optimistic, ...list]);
    this.errorSignal.set(null);

    return this.gateway.createRecordatorio(titulo).pipe(
      tap((saved) => {
        this.recordatoriosSignal.update((list) =>
          list.map((item) => (item.id === optimistic.id ? saved : item))
        );
      }),
      catchError((err) => {
        this.recordatoriosSignal.set(previous);
        this.errorSignal.set(this.resolveErrorMessage(err, 'No se pudo crear el recordatorio.'));
        return throwError(() => err);
      })
    );
  }

  completeRecordatorio(id: string): Observable<Recordatorio | void> {
    if (!this.gateway) return EMPTY;

    const previous = this.recordatoriosSignal();
    this.recordatoriosSignal.update((list) =>
      list.map((item) => (item.id === id ? { ...item, completado: true } : item))
    );
    this.errorSignal.set(null);

    return this.gateway.completeRecordatorio(id).pipe(
      tap((server) => {
        if (server && 'id' in server) {
          this.recordatoriosSignal.update((list) =>
            list.map((item) => (item.id === id ? server : item))
          );
        }
        this.agendaSignal.update((current) => ({
          ...current,
          items: current.items.map((item) =>
            item.tipo === 'RECORDATORIO' && item.itemId === id ? { ...item, completado: true } : item
          ),
        }));
      }),
      catchError((err) => {
        this.recordatoriosSignal.set(previous);
        const fallback =
          err?.status === 409
            ? 'Este recordatorio ya estaba completado.'
            : 'No se pudo completar el recordatorio.';
        this.errorSignal.set(this.resolveErrorMessage(err, fallback));
        return throwError(() => err);
      })
    );
  }

  createRutina(rawTitle: string, seriesTotales: number): Observable<RutinaDiaria> {
    const titulo = rawTitle.trim();
    const clampedSeries = Math.max(1, Math.min(12, Math.round(seriesTotales)));
    if (!titulo || !this.gateway) return EMPTY;

    const previous = this.rutinasSignal();
    const optimistic: RutinaDiaria = {
      id: `rut-local-${Date.now()}`,
      titulo,
      seriesTotales: clampedSeries,
      seriesCompletadasHoy: 0,
    };
    this.rutinasSignal.update((list) => [optimistic, ...list]);
    this.errorSignal.set(null);

    return this.gateway.createRutina(titulo, clampedSeries).pipe(
      tap((saved) => {
        this.rutinasSignal.update((list) =>
          list.map((item) => (item.id === optimistic.id ? saved : item))
        );
      }),
      catchError((err) => {
        this.rutinasSignal.set(previous);
        this.errorSignal.set(this.resolveErrorMessage(err, 'No se pudo crear la rutina diaria.'));
        return throwError(() => err);
      })
    );
  }

  markRutinaSeries(id: string, fecha = this.selectedDateSignal()): Observable<RutinaDiaria | void> {
    if (!this.gateway) return EMPTY;

    const currentRoutine = this.rutinas().find((r) => r.id === id);
    const previousMap = this.dailyRutinaProgressSignal();
    const prevCount = currentRoutine?.seriesCompletadasHoy ?? 0;
    const nextCount = currentRoutine
      ? Math.min(currentRoutine.seriesTotales, prevCount + 1)
      : prevCount + 1;

    this.dailyRutinaProgressSignal.update((byDate) => ({
      ...byDate,
      [fecha]: {
        ...(byDate[fecha] ?? {}),
        [id]: nextCount,
      },
    }));
    this.errorSignal.set(null);

    return this.gateway.markRutinaSeries(id, fecha).pipe(
      tap((server) => {
        if (server && typeof server.seriesCompletadasHoy === 'number') {
          this.dailyRutinaProgressSignal.update((byDate) => ({
            ...byDate,
            [fecha]: {
              ...(byDate[fecha] ?? {}),
              [id]: server.seriesCompletadasHoy!,
            },
          }));
        }
        this.agendaSignal.update((current) => ({
          ...current,
          items: current.items.map((item) =>
            item.tipo === 'RUTINA' && item.itemId === id
              ? {
                  ...item,
                  seriesCompletadas: nextCount,
                  completado: nextCount >= (item.seriesTotales ?? currentRoutine?.seriesTotales ?? 1),
                }
              : item
          ),
        }));
      }),
      catchError((err) => {
        this.dailyRutinaProgressSignal.set(previousMap);
        const fallback =
          err?.status === 409
            ? 'Ya completaste todas las series de esta rutina para hoy.'
            : 'No se pudo registrar la serie de la rutina.';
        this.errorSignal.set(this.resolveErrorMessage(err, fallback));
        return throwError(() => err);
      })
    );
  }

  deleteRutina(id: string): Observable<void> {
    if (!this.gateway) return EMPTY;

    const previous = this.rutinasSignal();
    this.rutinasSignal.update((list) => list.filter((r) => r.id !== id));
    this.errorSignal.set(null);

    return this.gateway.deleteRutina(id).pipe(
      catchError((err) => {
        this.rutinasSignal.set(previous);
        this.errorSignal.set(this.resolveErrorMessage(err, 'No se pudo eliminar la rutina.'));
        return throwError(() => err);
      })
    );
  }

  planificarItem(
    tipo: TipoItemAgenda,
    itemId: string,
    faseDia: FaseDia,
    horaProgramada: string,
    fecha = this.selectedDateSignal()
  ): Observable<AgendaDia> {
    if (!this.gateway) return EMPTY;

    this.errorSignal.set(null);
    return this.gateway
      .planificarItem(tipo, { itemId, fecha, faseDia, horaProgramada })
      .pipe(
        switchMap(() => this.gateway!.getAgendaDia(fecha)),
        tap((updatedAgenda) => {
          this.agendaSignal.set(updatedAgenda);
        }),
        catchError((err) => {
          const fallback =
            err?.status === 409
              ? 'Este día ya está cerrado y no admite cambios en la planificación.'
              : 'No se pudo planificar el bloque en la agenda.';
          this.errorSignal.set(this.resolveErrorMessage(err, fallback));
          return throwError(() => err);
        })
      );
  }

  desplanificarItem(
    tipo: TipoItemAgenda,
    itemId: string,
    fecha = this.selectedDateSignal()
  ): Observable<void> {
    if (!this.gateway) return EMPTY;

    const previous = this.agendaSignal();
    this.agendaSignal.update((current) => ({
      ...current,
      items: current.items.filter((item) => !(item.tipo === tipo && item.itemId === itemId)),
    }));
    this.errorSignal.set(null);

    return this.gateway.desplanificarItem(fecha, tipo, itemId).pipe(
      catchError((err) => {
        this.agendaSignal.set(previous);
        const fallback =
          err?.status === 409
            ? 'No se pueden quitar bloques de un día ya cerrado.'
            : 'No se pudo quitar el bloque de la agenda.';
        this.errorSignal.set(this.resolveErrorMessage(err, fallback));
        return throwError(() => err);
      })
    );
  }

  loadPreguntasCierre(): Observable<string[]> {
    if (!this.gateway) return of([]);
    return this.gateway.getPreguntasCierre().pipe(
      tap((questions) => this.preguntasCierreSignal.set(questions)),
      catchError(() => of([]))
    );
  }

  cerrarDia(reflexiones: readonly ReflexionDiaria[], fecha = this.selectedDateSignal()): Observable<void> {
    if (!this.gateway) return EMPTY;

    this.errorSignal.set(null);
    return this.gateway.cerrarDia({ fecha, reflexiones }).pipe(
      tap(() => {
        this.agendaSignal.update((current) => ({
          ...current,
          diaCerrado: true,
          reflexiones,
        }));
      }),
      catchError((err) => {
        const fallback =
          err?.status === 409
            ? 'Esta jornada ya fue cerrada anteriormente.'
            : 'No se pudo cerrar el día con tus reflexiones.';
        this.errorSignal.set(this.resolveErrorMessage(err, fallback));
        return throwError(() => err);
      })
    );
  }

  clearError(): void {
    this.errorSignal.set(null);
  }

  private resolveErrorMessage(err: unknown, fallback: string): string {
    const candidate = err as { error?: { message?: string }; message?: string } | null | undefined;
    return candidate?.error?.message || candidate?.message || fallback;
  }
}
