import { Injectable, computed, inject, signal } from '@angular/core';
import { EMPTY, Observable, forkJoin, of } from 'rxjs';
import { catchError, map, switchMap, tap } from 'rxjs/operators';
import {
  AgendaItem,
  DIAS_LABORALES,
  DiaSemana,
  FaseDia,
  HistorialDia,
  getDiaSemanaFromIsoDate,
  routineAppliesOnDate,
} from '../../../core/models/agenda.model';
import { AgendaGatewayPort } from '../../../core/ports/agenda.gateway';
import {
  AgendaService,
  formatLocalIsoDate,
  shiftIsoDate,
} from '../../../core/services/agenda.service';
import { LayoutService } from '../../../core/services/layout.service';
import { extractApiErrorMessage } from '../../../core/utils/api-error.util';
import {
  detectScheduleConflict,
  findNextAvailableTimeInPhase,
  formatTimeDisplay,
} from '../../../core/utils/time-format.util';

export interface CalendarPhaseMeta {
  readonly id: FaseDia;
  readonly label: string;
  readonly rangeHint: string;
  readonly icon: string;
  readonly defaultHour: string;
}

export const CALENDAR_PHASES: readonly CalendarPhaseMeta[] = [
  {
    id: 'MANANA',
    label: 'Mañana',
    rangeHint: '06:00 – 12:00',
    icon: 'wb_twilight',
    defaultHour: '09:00',
  },
  {
    id: 'TARDE',
    label: 'Tarde',
    rangeHint: '12:00 – 19:00',
    icon: 'light_mode',
    defaultHour: '14:00',
  },
  {
    id: 'NOCHE',
    label: 'Noche',
    rangeHint: '19:00 – 23:59',
    icon: 'nights_stay',
    defaultHour: '20:00',
  },
];

const DEFAULT_HOUR_BY_PHASE: Record<FaseDia, string> = {
  MANANA: '09:00',
  TARDE: '14:00',
  NOCHE: '20:00',
};

const PHASE_LABEL_BY_ID: Record<FaseDia, string> = {
  MANANA: 'Mañana',
  TARDE: 'Tarde',
  NOCHE: 'Noche',
};

export interface CalendarWeekDay {
  readonly iso: string;
  readonly diaSemana: DiaSemana;
  readonly weekdayShort: string;
  readonly dayNumber: number;
  readonly isToday: boolean;
  readonly isSelected: boolean;
  readonly diaCerrado: boolean;
  readonly items: readonly AgendaItem[];
  readonly itemsByPhase: Readonly<Record<FaseDia, readonly AgendaItem[]>>;
  readonly activeHabitsCount: number;
  readonly focusMinutes: number;
  readonly completedCount: number;
  readonly totalCount: number;
}

export interface CalendarWeekSummary {
  readonly totalBlocks: number;
  readonly completedBlocks: number;
  readonly completionPercent: number;
  readonly closedDaysCount: number;
  readonly focusCount: number;
  readonly routineCount: number;
  readonly reminderCount: number;
  readonly totalFocusMinutes: number;
}

export function formatFocusMinutes(totalMinutes: number): string {
  const safe = Math.max(0, Math.round(totalMinutes));
  if (safe === 0) return '';
  const hours = Math.floor(safe / 60);
  const mins = safe % 60;
  if (hours === 0) return `${mins}m`;
  if (mins === 0) return `${hours}h`;
  return `${hours}h ${mins}m`;
}

export interface MoveBlockResult {
  readonly moved: boolean;
  readonly message: string;
}

export interface ReplicateWeekdaysResult {
  readonly replicatedDays: number;
  readonly blocksAdded: number;
  readonly message: string;
}

const WEEKDAY_LABELS: Record<DiaSemana, string> = {
  LUN: 'LUN',
  MAR: 'MAR',
  MIE: 'MIÉ',
  JUE: 'JUE',
  VIE: 'VIE',
  SAB: 'SÁB',
  DOM: 'DOM',
};

const FASE_RANK: Record<AgendaItem['faseDia'], number> = {
  MANANA: 0,
  TARDE: 1,
  NOCHE: 2,
};

export function parseLocalIsoDate(isoDate: string): Date {
  const [y, m, d] = isoDate.split('-').map(Number);
  return new Date(y, (m || 1) - 1, d || 1);
}

export function getMondayIsoDate(referenceIso: string): string {
  const date = parseLocalIsoDate(referenceIso);
  const jsDay = date.getDay(); // 0 = Sun, 1 = Mon, ..., 6 = Sat
  const diffToMonday = jsDay === 0 ? -6 : 1 - jsDay;
  return shiftIsoDate(referenceIso, diffToMonday);
}

export function buildWeekDates(mondayIso: string): string[] {
  return Array.from({ length: 7 }, (_, offset) => shiftIsoDate(mondayIso, offset));
}

export function getIsoWeekNumber(isoDate: string): number {
  const date = parseLocalIsoDate(isoDate);
  const utc = new Date(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()));
  const dayNum = utc.getUTCDay() || 7;
  utc.setUTCDate(utc.getUTCDate() + 4 - dayNum);
  const yearStart = new Date(Date.UTC(utc.getUTCFullYear(), 0, 1));
  return Math.ceil(((utc.getTime() - yearStart.getTime()) / 86_400_000 + 1) / 7);
}

export function formatWeekRangeLabel(mondayIso: string): string {
  const start = parseLocalIsoDate(mondayIso);
  const end = parseLocalIsoDate(shiftIsoDate(mondayIso, 6));
  const startMonth = start.toLocaleDateString('es-ES', { month: 'long' });
  const endMonth = end.toLocaleDateString('es-ES', { month: 'long' });
  const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);

  if (start.getMonth() === end.getMonth()) {
    return `${start.getDate()} – ${end.getDate()} ${cap(endMonth)}`;
  }
  const startShort = cap(start.toLocaleDateString('es-ES', { month: 'short' }));
  const endShort = cap(end.toLocaleDateString('es-ES', { month: 'short' }));
  return `${start.getDate()} ${startShort} – ${end.getDate()} ${endShort}`;
}

export function formatShortDateLabel(isoDate: string): string {
  const date = parseLocalIsoDate(isoDate);
  const text = date.toLocaleDateString('es-ES', {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
  });
  return text.charAt(0).toUpperCase() + text.slice(1);
}

function sortItemsChronologically(items: readonly AgendaItem[]): AgendaItem[] {
  return [...items].sort((a, b) => {
    const hourCmp = (a.horaProgramada ?? '99:99').localeCompare(b.horaProgramada ?? '99:99');
    if (hourCmp !== 0) return hourCmp;
    return FASE_RANK[a.faseDia] - FASE_RANK[b.faseDia];
  });
}

function groupItemsByPhase(
  items: readonly AgendaItem[]
): Readonly<Record<FaseDia, readonly AgendaItem[]>> {
  const buckets: Record<FaseDia, AgendaItem[]> = {
    MANANA: [],
    TARDE: [],
    NOCHE: [],
  };
  for (const item of items) {
    const phase: FaseDia =
      item.faseDia === 'TARDE' || item.faseDia === 'NOCHE' ? item.faseDia : 'MANANA';
    buckets[phase].push(item);
  }
  return buckets;
}

@Injectable({
  providedIn: 'root',
})
export class CalendarWeekStateService {
  private readonly gateway = inject(AgendaGatewayPort, { optional: true });
  private readonly agendaService = inject(AgendaService);
  private readonly layoutService = inject(LayoutService);

  private readonly todayIso = formatLocalIsoDate(new Date());
  private readonly currentWeekMondayIso = getMondayIsoDate(this.todayIso);

  private readonly weekStartSignal = signal<string>(this.currentWeekMondayIso);
  private readonly selectedDaySignal = signal<string>(this.todayIso);
  private readonly historyByDateSignal = signal<Record<string, HistorialDia>>({});
  private readonly isLoadingSignal = signal<boolean>(false);
  private readonly isMutatingSignal = signal<boolean>(false);
  private readonly errorSignal = signal<string | null>(null);
  private requestSeq = 0;
  private readonly loadedWeeks = new Set<string>();

  readonly weekStartIso = computed(() => this.weekStartSignal());
  readonly selectedDayIso = computed(() => this.selectedDaySignal());
  readonly isLoading = computed(() => this.isLoadingSignal());
  readonly isMutating = computed(() => this.isMutatingSignal());
  readonly error = computed(() => this.errorSignal());

  readonly weekRangeLabel = computed(() => formatWeekRangeLabel(this.weekStartSignal()));
  readonly weekYear = computed(() => parseLocalIsoDate(this.weekStartSignal()).getFullYear());
  readonly weekNumber = computed(() => getIsoWeekNumber(this.weekStartSignal()));
  readonly isCurrentWeek = computed(() => this.weekStartSignal() === this.currentWeekMondayIso);

  readonly weekDays = computed<readonly CalendarWeekDay[]>(() => {
    const dates = buildWeekDates(this.weekStartSignal());
    const historyMap = this.historyByDateSignal();
    const selected = this.selectedDaySignal();
    const allRoutines = this.agendaService.rutinas();
    const cycleMinutes = this.layoutService.focusMinutes();

    return dates.map((iso) => {
      const entry = historyMap[iso];
      const diaSemana = getDiaSemanaFromIsoDate(iso);
      const items = sortItemsChronologically(entry?.items ?? []);
      const completedCount = items.filter((item) => Boolean(item.completado)).length;
      const activeHabitsCount = allRoutines.filter((r) => routineAppliesOnDate(r, iso)).length;
      const focusMinutes = items.reduce(
        (sum, item) =>
          item.tipo === 'ENFOQUE'
            ? sum + Math.max(1, item.pomodorosEstimados ?? 1) * cycleMinutes
            : sum,
        0
      );

      return {
        iso,
        diaSemana,
        weekdayShort: WEEKDAY_LABELS[diaSemana],
        dayNumber: parseLocalIsoDate(iso).getDate(),
        isToday: iso === this.todayIso,
        isSelected: iso === selected,
        diaCerrado: Boolean(entry?.diaCerrado),
        items,
        itemsByPhase: groupItemsByPhase(items),
        activeHabitsCount,
        focusMinutes,
        completedCount,
        totalCount: items.length,
      };
    });
  });

  readonly selectedDay = computed<CalendarWeekDay>(() => {
    const days = this.weekDays();
    return days.find((d) => d.isSelected) ?? days[0];
  });

  readonly canReplicateSelectedDay = computed<boolean>(() => {
    const source = this.selectedDay();
    if (!source || source.items.length === 0) return false;
    return this.weekDays().some(
      (day) =>
        day.iso !== source.iso &&
        !day.diaCerrado &&
        DIAS_LABORALES.includes(day.diaSemana)
    );
  });

  readonly weekSummary = computed<CalendarWeekSummary>(() => {
    const days = this.weekDays();
    let totalBlocks = 0;
    let completedBlocks = 0;
    let closedDaysCount = 0;
    let focusCount = 0;
    let routineCount = 0;
    let reminderCount = 0;
    let totalFocusMinutes = 0;

    for (const day of days) {
      if (day.diaCerrado) closedDaysCount++;
      totalBlocks += day.totalCount;
      completedBlocks += day.completedCount;
      totalFocusMinutes += day.focusMinutes;
      for (const item of day.items) {
        if (item.tipo === 'ENFOQUE') focusCount++;
        else if (item.tipo === 'RUTINA') routineCount++;
        else reminderCount++;
      }
    }

    const completionPercent =
      totalBlocks > 0 ? Math.round((completedBlocks / totalBlocks) * 100) : 0;

    return {
      totalBlocks,
      completedBlocks,
      completionPercent,
      closedDaysCount,
      focusCount,
      routineCount,
      reminderCount,
      totalFocusMinutes,
    };
  });

  loadWeek(mondayIso = this.weekStartSignal()): Observable<HistorialDia[]> {
    const normalizedMonday = getMondayIsoDate(mondayIso);
    const sundayIso = shiftIsoDate(normalizedMonday, 6);
    const seq = ++this.requestSeq;

    this.weekStartSignal.set(normalizedMonday);
    const datesInWeek = buildWeekDates(normalizedMonday);
    if (!datesInWeek.includes(this.selectedDaySignal())) {
      this.selectedDaySignal.set(
        datesInWeek.includes(this.todayIso) ? this.todayIso : normalizedMonday
      );
    }

    if (!this.gateway) {
      return of([]);
    }

    if (!this.loadedWeeks.has(normalizedMonday)) {
      this.isLoadingSignal.set(true);
    }
    this.errorSignal.set(null);

    return this.gateway.getHistorial(normalizedMonday, sundayIso).pipe(
      tap((entries) => {
        if (seq !== this.requestSeq) return;
        const weekDatesSet = new Set(datesInWeek);
        this.historyByDateSignal.update((prev) => {
          const nextMap: Record<string, HistorialDia> = {};
          for (const [fecha, entry] of Object.entries(prev)) {
            if (!weekDatesSet.has(fecha)) {
              nextMap[fecha] = entry;
            }
          }
          for (const entry of entries) {
            nextMap[entry.fecha] = entry;
          }
          return nextMap;
        });
        this.loadedWeeks.add(normalizedMonday);
        this.isLoadingSignal.set(false);
      }),
      catchError(() => {
        if (seq !== this.requestSeq) return EMPTY;
        this.isLoadingSignal.set(false);
        this.errorSignal.set('No se pudo cargar la semana del calendario.');
        return of([]);
      })
    );
  }

  shiftWeek(deltaWeeks: number): Observable<HistorialDia[]> {
    const nextMonday = shiftIsoDate(this.weekStartSignal(), deltaWeeks * 7);
    return this.loadWeek(nextMonday);
  }

  goToCurrentWeek(): Observable<HistorialDia[]> {
    this.selectedDaySignal.set(this.todayIso);
    return this.loadWeek(this.currentWeekMondayIso);
  }

  selectDay(isoDate: string): void {
    this.selectedDaySignal.set(isoDate);
  }

  moveBlock(
    sourceFecha: string,
    targetFecha: string,
    item: AgendaItem,
    targetFase: FaseDia = item.faseDia,
    explicitHour?: string | null
  ): Observable<MoveBlockResult> {
    if (!this.gateway) {
      return of({ moved: false, message: 'No hay conexión con la agenda.' });
    }
    const normalizedExplicit = explicitHour?.trim() || null;
    if (
      sourceFecha === targetFecha &&
      item.faseDia === targetFase &&
      (!normalizedExplicit || normalizedExplicit === (item.horaProgramada ?? ''))
    ) {
      return of({ moved: false, message: '' });
    }

    const days = this.weekDays();
    const sourceDay = days.find((d) => d.iso === sourceFecha);
    const targetDay = days.find((d) => d.iso === targetFecha);

    if (sourceDay?.diaCerrado) {
      return of({ moved: false, message: 'No se pueden mover bloques de una jornada cerrada.' });
    }
    if (targetDay?.diaCerrado) {
      return of({ moved: false, message: 'El día de destino ya está cerrado.' });
    }

    const sameDay = sourceFecha === targetFecha;
    if (
      !sameDay &&
      targetDay?.items.some((existing) => existing.tipo === item.tipo && existing.itemId === item.itemId)
    ) {
      return of({
        moved: false,
        message: `Este bloque ya está agendado el ${formatShortDateLabel(targetFecha)}.`,
      });
    }

    const originalHour = item.horaProgramada || DEFAULT_HOUR_BY_PHASE[item.faseDia];
    const desiredHour =
      normalizedExplicit ??
      (targetFase === item.faseDia ? originalHour : DEFAULT_HOUR_BY_PHASE[targetFase]);
    const targetItems = targetDay?.items ?? [];
    const exclude = sameDay ? { tipo: item.tipo, itemId: item.itemId } : null;
    const initialConflict = detectScheduleConflict(desiredHour, item.tipo, targetItems, exclude);
    const nextHour =
      initialConflict?.severity === 'blocking'
        ? findNextAvailableTimeInPhase(targetFase, targetItems, item.tipo, null, exclude)
        : desiredHour;
    const resolvedConflict = detectScheduleConflict(nextHour, item.tipo, targetItems, exclude);
    if (resolvedConflict?.severity === 'blocking') {
      return of({
        moved: false,
        message: `La franja ${PHASE_LABEL_BY_ID[targetFase]} ya no tiene horario libre ese día.`,
      });
    }
    const displayNextHour = formatTimeDisplay(nextHour, this.layoutService.timeFormat());

    this.isMutatingSignal.set(true);
    this.errorSignal.set(null);

    const hasAtomicReschedule = typeof this.gateway.reprogramarItem === 'function';
    const mutation$ = hasAtomicReschedule
      ? this.gateway
          .reprogramarItem({
            tipo: item.tipo,
            itemId: item.itemId,
            fechaOrigen: sourceFecha,
            fechaDestino: targetFecha,
            faseDia: targetFase,
            horaProgramada: nextHour,
          })
          .pipe(map(() => null as string | null))
      : sameDay
        ? this.gateway.desplanificarItem(sourceFecha, item.tipo, item.itemId).pipe(
            switchMap(() =>
              this.gateway!
                .planificarItem(item.tipo, {
                  itemId: item.itemId,
                  fecha: targetFecha,
                  faseDia: targetFase,
                  horaProgramada: nextHour,
                })
                .pipe(
                  catchError((err) =>
                    this.gateway!
                      .planificarItem(item.tipo, {
                        itemId: item.itemId,
                        fecha: sourceFecha,
                        faseDia: item.faseDia,
                        horaProgramada: originalHour,
                      })
                      .pipe(
                        catchError(() => of(void 0)),
                        map(() => extractApiErrorMessage(err, 'No se pudo mover el bloque.'))
                      )
                  ),
                  map((result) => (typeof result === 'string' ? result : null))
                )
            )
          )
        : this.gateway
            .planificarItem(item.tipo, {
              itemId: item.itemId,
              fecha: targetFecha,
              faseDia: targetFase,
              horaProgramada: nextHour,
            })
            .pipe(
              switchMap(() => this.gateway!.desplanificarItem(sourceFecha, item.tipo, item.itemId)),
              map(() => null as string | null)
            );

    return mutation$.pipe(
      switchMap((errorMsg) => {
        if (errorMsg) {
          this.isMutatingSignal.set(false);
          return of({ moved: false, message: errorMsg });
        }
        return this.loadWeek().pipe(
          tap(() => {
            this.isMutatingSignal.set(false);
            this.syncActiveAgendaIfAffected([sourceFecha, targetFecha]);
          }),
          map(() => ({
            moved: true,
            message: sameDay
              ? `Bloque movido a ${PHASE_LABEL_BY_ID[targetFase]} (${displayNextHour}).`
              : `Bloque movido a ${formatShortDateLabel(targetFecha)} (${displayNextHour}).`,
          }))
        );
      }),
      catchError((err) => {
        this.isMutatingSignal.set(false);
        return of({
          moved: false,
          message: extractApiErrorMessage(err, 'No se pudo mover el bloque.'),
        });
      })
    );
  }

  duplicateBlock(
    targetFecha: string,
    item: AgendaItem,
    targetFase: FaseDia = item.faseDia
  ): Observable<MoveBlockResult> {
    if (!this.gateway) {
      return of({ moved: false, message: 'No hay conexión con la agenda.' });
    }

    const targetDay = this.weekDays().find((d) => d.iso === targetFecha);
    if (targetDay?.diaCerrado) {
      return of({ moved: false, message: 'El día de destino ya está cerrado.' });
    }
    if (
      targetDay?.items.some((existing) => existing.tipo === item.tipo && existing.itemId === item.itemId)
    ) {
      return of({
        moved: false,
        message: `Este bloque ya existe el ${formatShortDateLabel(targetFecha)}.`,
      });
    }

    const originalHour = item.horaProgramada || DEFAULT_HOUR_BY_PHASE[item.faseDia];
    const desiredHour =
      targetFase === item.faseDia ? originalHour : DEFAULT_HOUR_BY_PHASE[targetFase];
    const targetItems = targetDay?.items ?? [];
    const initialConflict = detectScheduleConflict(desiredHour, item.tipo, targetItems);
    const nextHour =
      initialConflict?.severity === 'blocking'
        ? findNextAvailableTimeInPhase(targetFase, targetItems, item.tipo)
        : desiredHour;
    if (detectScheduleConflict(nextHour, item.tipo, targetItems)?.severity === 'blocking') {
      return of({
        moved: false,
        message: `La franja ${PHASE_LABEL_BY_ID[targetFase]} ya no tiene horario libre ese día.`,
      });
    }

    const displayHour = formatTimeDisplay(nextHour, this.layoutService.timeFormat());
    this.isMutatingSignal.set(true);
    this.errorSignal.set(null);

    return this.gateway
      .planificarItem(item.tipo, {
        itemId: item.itemId,
        fecha: targetFecha,
        faseDia: targetFase,
        horaProgramada: nextHour,
      })
      .pipe(
        switchMap(() => this.loadWeek()),
        tap(() => {
          this.isMutatingSignal.set(false);
          this.syncActiveAgendaIfAffected([targetFecha]);
        }),
        map(() => ({
          moved: true,
          message: `Bloque duplicado en ${formatShortDateLabel(targetFecha)} (${displayHour}).`,
        })),
        catchError((err) => {
          this.isMutatingSignal.set(false);
          return of({
            moved: false,
            message: extractApiErrorMessage(err, 'No se pudo duplicar el bloque.'),
          });
        })
      );
  }

  replicateDayToWeekdays(sourceFecha: string): Observable<ReplicateWeekdaysResult> {
    if (!this.gateway) {
      return of({
        replicatedDays: 0,
        blocksAdded: 0,
        message: 'No hay conexión con la agenda.',
      });
    }

    const days = this.weekDays();
    const sourceDay = days.find((d) => d.iso === sourceFecha);
    if (!sourceDay || sourceDay.items.length === 0) {
      return of({
        replicatedDays: 0,
        blocksAdded: 0,
        message: 'El día seleccionado no tiene bloques para replicar.',
      });
    }

    const targetWeekdays = days.filter(
      (day) =>
        day.iso !== sourceFecha &&
        !day.diaCerrado &&
        DIAS_LABORALES.includes(day.diaSemana)
    );
    if (targetWeekdays.length === 0) {
      return of({
        replicatedDays: 0,
        blocksAdded: 0,
        message: 'No hay otros días laborales abiertos esta semana.',
      });
    }

    const routineById = new Map(this.agendaService.rutinas().map((r) => [r.id, r]));
    const requests: Observable<{ fecha: string; ok: boolean }>[] = [];

    for (const target of targetWeekdays) {
      const existingKeys = new Set(target.items.map((i) => `${i.tipo}:${i.itemId}`));
      const simulatedTargetItems: AgendaItem[] = [...target.items];

      for (const item of sourceDay.items) {
        const key = `${item.tipo}:${item.itemId}`;
        if (existingKeys.has(key)) continue;

        if (item.tipo === 'RUTINA') {
          const routine = routineById.get(item.itemId);
          if (routine && !routineAppliesOnDate(routine, target.iso)) {
            continue;
          }
        } else if (item.completado) {
          // Do not clone globally completed focus tasks or one-off reminders
          continue;
        }

        const desiredHour = item.horaProgramada || DEFAULT_HOUR_BY_PHASE[item.faseDia];
        const conflict = detectScheduleConflict(desiredHour, item.tipo, simulatedTargetItems);
        const resolvedHour =
          conflict?.severity === 'blocking'
            ? findNextAvailableTimeInPhase(item.faseDia, simulatedTargetItems, item.tipo)
            : desiredHour;
        if (detectScheduleConflict(resolvedHour, item.tipo, simulatedTargetItems)?.severity === 'blocking') {
          continue;
        }

        simulatedTargetItems.push({ ...item, horaProgramada: resolvedHour });
        requests.push(
          this.gateway
            .planificarItem(item.tipo, {
              itemId: item.itemId,
              fecha: target.iso,
              faseDia: item.faseDia,
              horaProgramada: resolvedHour,
            })
            .pipe(
              map(() => ({ fecha: target.iso, ok: true })),
              catchError(() => of({ fecha: target.iso, ok: false }))
            )
        );
      }
    }

    if (requests.length === 0) {
      return of({
        replicatedDays: 0,
        blocksAdded: 0,
        message: 'Los días laborales abiertos ya tienen estos bloques.',
      });
    }

    this.isMutatingSignal.set(true);
    this.errorSignal.set(null);

    return forkJoin(requests).pipe(
      switchMap((results) => {
        const succeeded = results.filter((r) => r.ok);
        const touchedDates = Array.from(new Set(succeeded.map((r) => r.fecha)));

        return this.loadWeek().pipe(
          tap(() => {
            this.isMutatingSignal.set(false);
            this.syncActiveAgendaIfAffected(touchedDates);
          }),
          map(() => {
            const blocksAdded = succeeded.length;
            const replicatedDays = touchedDates.length;
            return {
              replicatedDays,
              blocksAdded,
              message:
                blocksAdded > 0
                  ? `${blocksAdded} bloque${blocksAdded === 1 ? '' : 's'} replicado${blocksAdded === 1 ? '' : 's'} en ${replicatedDays} día${replicatedDays === 1 ? '' : 's'} laboral${replicatedDays === 1 ? '' : 'es'}.`
                  : 'No se pudieron replicar bloques en la semana.',
            };
          })
        );
      }),
      catchError((err) => {
        this.isMutatingSignal.set(false);
        return of({
          replicatedDays: 0,
          blocksAdded: 0,
          message: extractApiErrorMessage(err, 'No se pudo replicar el horario en la semana.'),
        });
      })
    );
  }

  private syncActiveAgendaIfAffected(affectedDates: readonly string[]): void {
    const activeDate = this.agendaService.selectedDate();
    if (affectedDates.includes(activeDate)) {
      this.agendaService.changeDate(activeDate).subscribe();
    } else if (affectedDates.includes(this.todayIso)) {
      this.agendaService.loadTodayAgenda().subscribe();
    }
  }
}
