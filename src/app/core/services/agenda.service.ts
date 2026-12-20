import { Injectable, computed, inject, signal } from '@angular/core';
import { EMPTY, Observable, forkJoin, of, throwError } from 'rxjs';
import { catchError, switchMap, tap } from 'rxjs/operators';
import {
  AgendaDia,
  AgendaItem,
  DiaSemana,
  FaseDia,
  Recordatorio,
  ReflexionDiaria,
  RutinaDiaria,
  TipoItemAgenda,
  normalizeDiasSemana,
  routineAppliesOnDate,
} from '../models/agenda.model';
import { AgendaGatewayPort } from '../ports/agenda.gateway';
import { extractApiErrorMessage } from '../utils/api-error.util';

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
  private readonly todayAgendaSignal = signal<AgendaDia | null>(null);
  private readonly recordatoriosSignal = signal<Recordatorio[]>([]);
  private readonly rutinasSignal = signal<RutinaDiaria[]>([]);
  private readonly dailyRutinaProgressSignal = signal<Record<string, Record<string, number>>>({});
  private readonly preguntasCierreSignal = signal<string[]>([]);
  private readonly isLoadingSignal = signal<boolean>(false);
  private readonly errorSignal = signal<string | null>(null);
  private dateRequestSeq = 0;
  private readonly loadedDates = new Set<string>();
  private readonly agendaByDateCache = new Map<string, AgendaDia>();

  readonly selectedDate = computed(() => this.selectedDateSignal());
  readonly agenda = computed(() => this.agendaSignal());
  readonly todayAgenda = computed(() => this.todayAgendaSignal());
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
      diasSemana: normalizeDiasSemana(rutina.diasSemana),
      seriesCompletadasHoy:
        localProgress[rutina.id] ??
        agendaRoutineMap.get(rutina.id) ??
        rutina.seriesCompletadasHoy ??
        0,
    }));
  });
  readonly rutinasForSelectedDate = computed(() => {
    const fecha = this.selectedDateSignal();
    return this.rutinas().filter((rutina) => routineAppliesOnDate(rutina, fecha));
  });
  readonly rutinasOtherDays = computed(() => {
    const fecha = this.selectedDateSignal();
    return this.rutinas().filter((rutina) => !routineAppliesOnDate(rutina, fecha));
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

    if (!this.loadedDates.has(fecha)) {
      this.isLoadingSignal.set(true);
    }
    this.errorSignal.set(null);

    return forkJoin({
      agenda: this.gateway
        .getAgendaDia(fecha)
        .pipe(catchError(() => of<AgendaDia>({ fecha, diaCerrado: false, items: [], reflexiones: [] }))),
      recordatorios: this.gateway.listRecordatorios().pipe(catchError(() => of<Recordatorio[]>([]))),
      rutinas: this.gateway.listRutinas(fecha).pipe(catchError(() => of<RutinaDiaria[]>([]))),
    }).pipe(
      tap(({ agenda, recordatorios, rutinas }) => {
        this.setAgendaState(agenda);
        this.recordatoriosSignal.set(recordatorios);
        this.rutinasSignal.set(rutinas);
        this.loadedDates.add(fecha);
        this.isLoadingSignal.set(false);
      }),
      switchMap(() => of(void 0))
    );
  }

  loadTodayAgenda(): Observable<AgendaDia | null> {
    if (!this.gateway) return of(null);
    const today = formatLocalIsoDate(new Date());
    return this.gateway.getAgendaDia(today).pipe(
      tap((agenda) => {
        this.todayAgendaSignal.set(agenda);
        if (this.selectedDateSignal() === today) {
          this.agendaSignal.set(agenda);
        }
      }),
      catchError(() => of(null))
    );
  }

  changeDate(fecha: string): Observable<AgendaDia> {
    const seq = ++this.dateRequestSeq;
    const emptyForDate: AgendaDia = { fecha, diaCerrado: false, items: [], reflexiones: [] };
    const cached = this.agendaByDateCache.get(fecha);
    this.selectedDateSignal.set(fecha);
    this.agendaSignal.set(cached ?? emptyForDate);
    this.errorSignal.set(null);

    if (!this.gateway) {
      return of(cached ?? emptyForDate);
    }

    if (!cached) {
      this.isLoadingSignal.set(true);
    }

    return forkJoin({
      agenda: this.gateway.getAgendaDia(fecha).pipe(
        catchError((err) => {
          if (err?.status === 404) {
            return of(emptyForDate);
          }
          return throwError(() => err);
        })
      ),
      rutinas: this.gateway.listRutinas(fecha).pipe(catchError(() => of<RutinaDiaria[] | null>(null))),
    }).pipe(
      tap(({ agenda, rutinas }) => {
        if (seq !== this.dateRequestSeq) return;
        this.setAgendaState(agenda);
        if (rutinas !== null) {
          this.rutinasSignal.set(rutinas);
        }
        this.isLoadingSignal.set(false);
      }),
      switchMap(({ agenda }) => of(agenda)),
      catchError((err) => {
        if (seq !== this.dateRequestSeq) return EMPTY;
        this.isLoadingSignal.set(false);
        this.agendaSignal.set(emptyForDate);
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
        this.updateAgendaItems((items) =>
          items.map((item) =>
            item.tipo === 'RECORDATORIO' && item.itemId === id ? { ...item, completado: true } : item
          )
        );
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

  updateRecordatorio(id: string, rawTitle: string): Observable<Recordatorio> {
    const titulo = rawTitle.trim();
    if (!titulo || !this.gateway) return EMPTY;

    const previous = this.recordatoriosSignal();
    const previousAgenda = this.agendaSignal();
    const previousToday = this.todayAgendaSignal();

    this.recordatoriosSignal.update((list) =>
      list.map((item) => (item.id === id ? { ...item, titulo } : item))
    );
    this.updateAgendaItems((items) =>
      items.map((item) =>
        item.tipo === 'RECORDATORIO' && item.itemId === id ? { ...item, titulo } : item
      )
    );
    this.errorSignal.set(null);

    return this.gateway.updateRecordatorio(id, titulo).pipe(
      tap((updated) => {
        this.recordatoriosSignal.update((list) =>
          list.map((item) => (item.id === id ? { ...item, ...updated } : item))
        );
        this.updateAgendaItems((items) =>
          items.map((item) =>
            item.tipo === 'RECORDATORIO' && item.itemId === id
              ? { ...item, titulo: updated.titulo }
              : item
          )
        );
      }),
      catchError((err) => {
        this.recordatoriosSignal.set(previous);
        this.agendaSignal.set(previousAgenda);
        this.todayAgendaSignal.set(previousToday);
        this.errorSignal.set(this.resolveErrorMessage(err, 'No se pudo actualizar el recordatorio.'));
        return throwError(() => err);
      })
    );
  }

  reopenRecordatorio(id: string): Observable<Recordatorio> {
    if (!this.gateway) return EMPTY;

    const previous = this.recordatoriosSignal();
    const previousAgenda = this.agendaSignal();
    const previousToday = this.todayAgendaSignal();

    this.recordatoriosSignal.update((list) =>
      list.map((item) => (item.id === id ? { ...item, completado: false } : item))
    );
    this.updateAgendaItems((items) =>
      items.map((item) =>
        item.tipo === 'RECORDATORIO' && item.itemId === id ? { ...item, completado: false } : item
      )
    );
    this.errorSignal.set(null);

    return this.gateway.reopenRecordatorio(id).pipe(
      tap((server) => {
        this.recordatoriosSignal.update((list) =>
          list.map((item) => (item.id === id ? server : item))
        );
      }),
      catchError((err) => {
        this.recordatoriosSignal.set(previous);
        this.agendaSignal.set(previousAgenda);
        this.todayAgendaSignal.set(previousToday);
        this.errorSignal.set(this.resolveErrorMessage(err, 'No se pudo reabrir el recordatorio.'));
        return throwError(() => err);
      })
    );
  }

  deleteRecordatorio(id: string): Observable<void> {
    if (!this.gateway) return EMPTY;

    const previous = this.recordatoriosSignal();
    const previousAgenda = this.agendaSignal();
    const previousToday = this.todayAgendaSignal();

    this.recordatoriosSignal.update((list) => list.filter((item) => item.id !== id));
    this.updateAgendaItems((items) =>
      items.filter((item) => !(item.tipo === 'RECORDATORIO' && item.itemId === id))
    );
    this.errorSignal.set(null);

    return this.gateway.deleteRecordatorio(id).pipe(
      catchError((err) => {
        this.recordatoriosSignal.set(previous);
        this.agendaSignal.set(previousAgenda);
        this.todayAgendaSignal.set(previousToday);
        this.errorSignal.set(this.resolveErrorMessage(err, 'No se pudo eliminar el recordatorio.'));
        return throwError(() => err);
      })
    );
  }

  createRutina(
    rawTitle: string,
    seriesTotales: number,
    diasSemana?: readonly DiaSemana[]
  ): Observable<RutinaDiaria> {
    const titulo = rawTitle.trim();
    const clampedSeries = Math.max(1, Math.min(12, Math.round(seriesTotales)));
    const normalizedDias = normalizeDiasSemana(diasSemana);
    if (!titulo || !this.gateway) return EMPTY;

    const previous = this.rutinasSignal();
    const optimistic: RutinaDiaria = {
      id: `rut-local-${Date.now()}`,
      titulo,
      seriesTotales: clampedSeries,
      seriesCompletadasHoy: 0,
      diasSemana: normalizedDias,
    };
    this.rutinasSignal.update((list) => [optimistic, ...list]);
    this.errorSignal.set(null);

    return this.gateway.createRutina(titulo, clampedSeries, normalizedDias).pipe(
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

  updateRutina(
    id: string,
    rawTitle: string,
    seriesTotales: number,
    diasSemana?: readonly DiaSemana[]
  ): Observable<RutinaDiaria> {
    const titulo = rawTitle.trim();
    const clampedSeries = Math.max(1, Math.min(12, Math.round(seriesTotales)));
    const normalizedDias = diasSemana ? normalizeDiasSemana(diasSemana) : undefined;
    if (!titulo || !this.gateway) return EMPTY;

    const previous = this.rutinasSignal();
    this.rutinasSignal.update((list) =>
      list.map((item) =>
        item.id === id
          ? {
              ...item,
              titulo,
              seriesTotales: clampedSeries,
              diasSemana: normalizedDias ?? item.diasSemana,
            }
          : item
      )
    );
    this.errorSignal.set(null);

    const req$ = normalizedDias
      ? this.gateway.updateRutina(id, titulo, clampedSeries, normalizedDias)
      : this.gateway.updateRutina(id, titulo, clampedSeries);

    return req$.pipe(
      tap((updated) => {
        this.rutinasSignal.update((list) =>
          list.map((item) => (item.id === id ? { ...item, ...updated } : item))
        );
      }),
      catchError((err) => {
        this.rutinasSignal.set(previous);
        this.errorSignal.set(this.resolveErrorMessage(err, 'No se pudo actualizar el hábito.'));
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
        this.updateAgendaItems((items) =>
          items.map((item) =>
            item.tipo === 'RUTINA' && item.itemId === id
              ? {
                  ...item,
                  seriesCompletadas: nextCount,
                  completado: nextCount >= (item.seriesTotales ?? currentRoutine?.seriesTotales ?? 1),
                }
              : item
          )
        );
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

  unmarkRutinaSeries(id: string, fecha = this.selectedDateSignal()): Observable<void> {
    if (!this.gateway) return EMPTY;

    const currentRoutine = this.rutinas().find((r) => r.id === id);
    const prevCount = currentRoutine?.seriesCompletadasHoy ?? 0;
    if (prevCount <= 0) return EMPTY;

    const previousMap = this.dailyRutinaProgressSignal();
    const previousAgenda = this.agendaSignal();
    const previousToday = this.todayAgendaSignal();
    const nextCount = Math.max(0, prevCount - 1);

    this.dailyRutinaProgressSignal.update((byDate) => ({
      ...byDate,
      [fecha]: {
        ...(byDate[fecha] ?? {}),
        [id]: nextCount,
      },
    }));
    this.updateAgendaItems((items) =>
      items.map((item) =>
        item.tipo === 'RUTINA' && item.itemId === id
          ? {
              ...item,
              seriesCompletadas: nextCount,
              completado: nextCount >= (item.seriesTotales ?? currentRoutine?.seriesTotales ?? 1),
            }
          : item
      )
    );
    this.errorSignal.set(null);

    return this.gateway.unmarkRutinaSeries(id, fecha).pipe(
      catchError((err) => {
        this.dailyRutinaProgressSignal.set(previousMap);
        this.agendaSignal.set(previousAgenda);
        this.todayAgendaSignal.set(previousToday);
        this.errorSignal.set(
          this.resolveErrorMessage(err, 'No se pudo deshacer la serie de la rutina.')
        );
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
          this.setAgendaState(updatedAgenda);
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
    const previousToday = this.todayAgendaSignal();
    this.updateAgendaItems((items) =>
      items.filter((item) => !(item.tipo === tipo && item.itemId === itemId))
    );
    this.errorSignal.set(null);

    return this.gateway.desplanificarItem(fecha, tipo, itemId).pipe(
      catchError((err) => {
        this.agendaSignal.set(previous);
        this.todayAgendaSignal.set(previousToday);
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
        if (fecha === formatLocalIsoDate(new Date())) {
          this.todayAgendaSignal.update((current) =>
            current ? { ...current, diaCerrado: true, reflexiones } : current
          );
        }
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

  copyScheduleFromPreviousDay(targetFecha = this.selectedDateSignal()): Observable<number> {
    if (!this.gateway) return of(0);
    if (this.agendaSignal().diaCerrado) return of(0);

    const desde = shiftIsoDate(targetFecha, -7);
    const hasta = shiftIsoDate(targetFecha, -1);
    const sameWeekday = desde;
    this.errorSignal.set(null);

    return this.gateway.getHistorial(desde, hasta).pipe(
      switchMap((history) => {
        const candidates = history.filter((entry) => (entry.items?.length ?? 0) > 0);
        if (candidates.length === 0) {
          return of(0);
        }

        const sameDayMatch = candidates.find((entry) => entry.fecha === sameWeekday);
        const latestMatch = [...candidates].sort((a, b) => b.fecha.localeCompare(a.fecha))[0];
        const sourceDay = sameDayMatch ?? latestMatch;
        const routineById = new Map(this.rutinas().map((r) => [r.id, r]));

        const blocksToCopy = (sourceDay.items ?? []).filter((item) => {
          if (item.tipo === 'RUTINA') {
            const routine = routineById.get(item.itemId);
            return routine ? routineAppliesOnDate(routine, targetFecha) : true;
          }
          // Avoid cloning already completed one-off reminders
          if (item.tipo === 'RECORDATORIO' && item.completado) {
            return false;
          }
          return true;
        });

        if (blocksToCopy.length === 0) {
          return of(0);
        }

        const requests = blocksToCopy.map((item) =>
          this.gateway!
            .planificarItem(item.tipo, {
              itemId: item.itemId,
              fecha: targetFecha,
              faseDia: item.faseDia,
              horaProgramada: item.horaProgramada || '09:00',
            })
            .pipe(catchError(() => of(void 0)))
        );

        return forkJoin(requests).pipe(
          switchMap(() => this.gateway!.getAgendaDia(targetFecha)),
          tap((updated) => this.setAgendaState(updated)),
          switchMap((updated) => of(updated.items.length))
        );
      }),
      catchError((err) => {
        this.errorSignal.set(this.resolveErrorMessage(err, 'No se pudo copiar el horario anterior.'));
        return throwError(() => err);
      })
    );
  }

  clearError(): void {
    this.errorSignal.set(null);
  }

  private setAgendaState(agenda: AgendaDia): void {
    this.agendaByDateCache.set(agenda.fecha, agenda);
    this.agendaSignal.set(agenda);
    if (agenda.fecha === formatLocalIsoDate(new Date())) {
      this.todayAgendaSignal.set(agenda);
    }
  }

  private updateAgendaItems(updater: (items: readonly AgendaItem[]) => AgendaItem[]): void {
    this.agendaSignal.update((current) => {
      const next = {
        ...current,
        items: updater(current.items),
      };
      this.agendaByDateCache.set(next.fecha, next);
      return next;
    });
    const today = formatLocalIsoDate(new Date());
    this.todayAgendaSignal.update((current) =>
      current && current.fecha === today
        ? { ...current, items: updater(current.items) }
        : current
    );
  }

  private resolveErrorMessage(err: unknown, fallback: string): string {
    return extractApiErrorMessage(err, fallback, { includeErrorMessage: true });
  }
}
