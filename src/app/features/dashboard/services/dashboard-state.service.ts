import { Injectable, computed, inject, signal } from '@angular/core';
import { Observable, of } from 'rxjs';
import { catchError, tap } from 'rxjs/operators';
import {
  AgendaDia,
  AgendaItem,
  FaseDia,
  HistorialDia,
  TipoItemAgenda,
  formatDiasSemanaSummary,
  routineAppliesOnDate,
} from '../../../core/models/agenda.model';
import { AgendaGatewayPort } from '../../../core/ports/agenda.gateway';
import {
  AgendaService,
  formatLocalIsoDate,
  shiftIsoDate,
} from '../../../core/services/agenda.service';
import { IdeaInboxService } from '../../../core/services/idea-inbox.service';
import { LayoutService } from '../../../core/services/layout.service';
import { TareaEnfoqueService } from '../../../core/services/tarea-enfoque.service';
import { formatTimeDisplay } from '../../../core/utils/time-format.util';
import {
  DashboardNowSnapshot,
  DashboardTodayBlocksSummary,
  DashboardWeekDayDot,
  DashboardWeekPulse,
  HabitProgressItem,
  HistoryRangeDays,
  JournalDayEntry,
  PhasePerformanceMetric,
  TrackerDayCell,
  TrackerDayStatus,
} from '../models/dashboard.model';

const WEEKDAY_INITIALS = ['D', 'L', 'M', 'X', 'J', 'V', 'S'] as const;
const MONDAY_FIRST_INITIALS = ['L', 'M', 'X', 'J', 'V', 'S', 'D'] as const;

const PHASE_SORT_ORDER: Record<FaseDia, number> = {
  MANANA: 0,
  TARDE: 1,
  NOCHE: 2,
};

const PHASE_DEFAULT_SORT_TIME: Record<FaseDia, string> = {
  MANANA: '09:00',
  TARDE: '14:00',
  NOCHE: '20:00',
};

const PHASE_META: ReadonlyArray<{ id: FaseDia; label: string; icon: string }> = [
  { id: 'MANANA', label: 'Mañana', icon: 'wb_twilight' },
  { id: 'TARDE', label: 'Tarde', icon: 'light_mode' },
  { id: 'NOCHE', label: 'Noche', icon: 'nights_stay' },
];

const PHASE_DISPLAY_LABEL: Record<FaseDia, string> = {
  MANANA: 'Mañana',
  TARDE: 'Tarde',
  NOCHE: 'Noche',
};

const ITEM_TYPE_LABEL: Record<TipoItemAgenda, string> = {
  ENFOQUE: 'Enfoque',
  RUTINA: 'Hábito',
  RECORDATORIO: 'Recordatorio',
};

function parseLocalIso(iso: string): Date {
  const [y, m, d] = iso.split('-').map(Number);
  return new Date(y, (m || 1) - 1, d || 1);
}

function getMondayIsoDate(iso: string): string {
  const date = parseLocalIso(iso);
  const jsDay = date.getDay(); // 0=Sun, 1=Mon, ...
  const diffToMonday = jsDay === 0 ? -6 : 1 - jsDay;
  return shiftIsoDate(iso, diffToMonday);
}

function formatEditorialDate(iso: string): string {
  const raw = parseLocalIso(iso).toLocaleDateString('es-ES', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
  });
  return raw.charAt(0).toUpperCase() + raw.slice(1);
}

function formatShortDayMonth(iso: string): string {
  const raw = parseLocalIso(iso).toLocaleDateString('es-ES', {
    day: 'numeric',
    month: 'short',
  });
  return raw.replace('.', '');
}

function normalizeSortTime(item: AgendaItem): string {
  const raw = item.horaProgramada?.trim();
  if (raw && /^\d{2}:\d{2}/.test(raw)) {
    return raw.slice(0, 5);
  }
  return PHASE_DEFAULT_SORT_TIME[item.faseDia];
}

function compareAgendaItemsChronologically(a: AgendaItem, b: AgendaItem): number {
  const timeCmp = normalizeSortTime(a).localeCompare(normalizeSortTime(b));
  if (timeCmp !== 0) return timeCmp;
  const phaseCmp = PHASE_SORT_ORDER[a.faseDia] - PHASE_SORT_ORDER[b.faseDia];
  if (phaseCmp !== 0) return phaseCmp;
  return a.titulo.localeCompare(b.titulo);
}

function getCurrentLocalHHmm(): string {
  const now = new Date();
  const h = String(now.getHours()).padStart(2, '0');
  const m = String(now.getMinutes()).padStart(2, '0');
  return `${h}:${m}`;
}

function resolvePhaseFromIsoTimestamp(timestamp: string | null | undefined): FaseDia | null {
  if (!timestamp) return null;
  const match = timestamp.match(/T(\d{2}):/);
  if (!match) return null;
  const hour = Number(match[1]);
  if (!Number.isFinite(hour) || hour < 0 || hour > 23) return null;
  if (hour < 12) return 'MANANA';
  if (hour < 18) return 'TARDE';
  return 'NOCHE';
}

@Injectable({
  providedIn: 'root',
})
export class DashboardStateService {
  private readonly agendaGateway = inject(AgendaGatewayPort, { optional: true });
  private readonly agendaService = inject(AgendaService);
  private readonly tareaService = inject(TareaEnfoqueService);
  private readonly ideaInboxService = inject(IdeaInboxService);
  private readonly layoutService = inject(LayoutService);

  private historySeq = 0;
  private weekSeq = 0;

  readonly selectedRange = signal<HistoryRangeDays>(14);
  readonly historial = signal<HistorialDia[]>([]);
  readonly weekHistorial = signal<HistorialDia[]>([]);
  readonly isLoadingHistory = signal<boolean>(false);

  readonly activeSanctuaryTask = this.tareaService.tareaActiva;
  readonly isPomodoroRunning = this.tareaService.isPomodoroActivo;
  readonly focusMinutesPerCycle = this.layoutService.focusMinutes;
  readonly timeFormat = this.layoutService.timeFormat;
  readonly focusTasks = this.tareaService.tareas;
  readonly pendingFocusTasks = this.tareaService.tareasPendientes;
  readonly pendingIdeas = this.ideaInboxService.ideas;
  readonly pendingIdeasCount = computed(() => this.pendingIdeas().length);
  readonly pendingReminders = this.agendaService.pendingRecordatorios;
  readonly pendingRemindersCount = computed(() => this.pendingReminders().length);

  readonly todayIso = computed(() => formatLocalIsoDate(new Date()));

  readonly todayAgendaSnapshot = computed<AgendaDia | null>(() => {
    const today = this.todayIso();
    const cachedToday = this.agendaService.todayAgenda();
    if (cachedToday && cachedToday.fecha === today) {
      return cachedToday;
    }
    const activeAgenda = this.agendaService.agenda();
    if (activeAgenda.fecha === today) {
      return activeAgenda;
    }
    return null;
  });

  /** Only routines scheduled for today's weekday (`diasSemana`), avoiding inflated denominators. */
  readonly todayRoutines = computed(() => {
    const today = this.todayIso();
    return this.agendaService.rutinas().filter((rutina) => routineAppliesOnDate(rutina, today));
  });

  readonly habitProgressItems = computed<readonly HabitProgressItem[]>(() => {
    return this.todayRoutines()
      .map((rutina) => {
        const totalSeries = Math.max(1, rutina.seriesTotales);
        const completedSeries = Math.min(totalSeries, Math.max(0, rutina.seriesCompletadasHoy ?? 0));
        const percent = Math.round((completedSeries / totalSeries) * 100);
        return {
          id: rutina.id,
          titulo: rutina.titulo,
          completedSeries,
          totalSeries,
          percent,
          isCompleted: completedSeries >= totalSeries,
          scheduleLabel: formatDiasSemanaSummary(rutina.diasSemana),
        };
      })
      .sort((a, b) => Number(a.isCompleted) - Number(b.isCompleted) || b.percent - a.percent);
  });

  readonly todayBlocksSummary = computed<DashboardTodayBlocksSummary>(() => {
    const agenda = this.todayAgendaSnapshot();
    if (!agenda) {
      return { completed: 0, total: 0, percent: 0, diaCerrado: false };
    }
    const total = agenda.items.length;
    const completed = agenda.items.filter((item) => Boolean(item.completado)).length;
    const percent = total > 0 ? Math.round((completed / total) * 100) : 0;
    return {
      completed,
      total,
      percent,
      diaCerrado: agenda.diaCerrado,
    };
  });

  readonly habitsTodaySummary = computed(() => {
    const list = this.todayRoutines();
    const total = list.length;
    const completed = list.filter((r) => (r.seriesCompletadasHoy ?? 0) >= r.seriesTotales).length;
    const percent = total > 0 ? Math.round((completed / total) * 100) : 0;
    return { completed, total, percent };
  });

  readonly focusSummary = computed(() => {
    const all = this.focusTasks();
    const fallbackMinutes = this.focusMinutesPerCycle();
    const completedCycles = all.reduce((sum, t) => sum + (t.pomodorosCompletados ?? 0), 0);
    const estimatedCycles = all.reduce((sum, t) => sum + Math.max(1, t.pomodorosEstimados), 0);
    const completedTasksCount = all.filter((t) => Boolean(t.completada)).length;
    const percent =
      estimatedCycles > 0 ? Math.min(100, Math.round((completedCycles / estimatedCycles) * 100)) : 0;

    let totalFocusMinutes = 0;
    let completedRecordedCycles = 0;
    let interruptedRecordedCycles = 0;
    const phaseCounts: Record<FaseDia, number> = { MANANA: 0, TARDE: 0, NOCHE: 0 };

    for (const task of all) {
      const ciclos = task.ciclos;
      if (Array.isArray(ciclos) && ciclos.length > 0) {
        let taskCompletedMinutes = 0;
        let taskCompletedCount = 0;
        for (const c of ciclos) {
          const isFocus = c.tipo === 'ENFOQUE' || c.tipo === 'POMODORO';
          if (!isFocus) continue;
          if (c.estado === 'COMPLETADO') {
            taskCompletedCount++;
            completedRecordedCycles++;
            taskCompletedMinutes += Math.max(1, c.duracionMinutos || fallbackMinutes);
            const phase = resolvePhaseFromIsoTimestamp(c.horaInicio);
            if (phase) phaseCounts[phase]++;
          } else if (c.estado === 'INTERRUMPIDO') {
            interruptedRecordedCycles++;
          }
        }
        const extraCycles = Math.max(0, (task.pomodorosCompletados ?? 0) - taskCompletedCount);
        totalFocusMinutes += taskCompletedMinutes + extraCycles * fallbackMinutes;
      } else {
        totalFocusMinutes += (task.pomodorosCompletados ?? 0) * fallbackMinutes;
      }
    }

    const totalFinishedAttempts = completedRecordedCycles + interruptedRecordedCycles;
    const focusQualityPercent =
      totalFinishedAttempts > 0
        ? Math.round((completedRecordedCycles / totalFinishedAttempts) * 100)
        : null;

    let peakFocusPhaseLabel: string | null = null;
    let maxPhaseCount = 0;
    for (const phase of ['MANANA', 'TARDE', 'NOCHE'] as const) {
      if (phaseCounts[phase] > maxPhaseCount) {
        maxPhaseCount = phaseCounts[phase];
        peakFocusPhaseLabel = PHASE_DISPLAY_LABEL[phase];
      }
    }

    return {
      completedCycles,
      estimatedCycles,
      completedTasksCount,
      totalTasksCount: all.length,
      percent,
      totalFocusMinutes,
      interruptedCycles: interruptedRecordedCycles,
      focusQualityPercent,
      peakFocusPhaseLabel,
    };
  });

  readonly nowSnapshot = computed<DashboardNowSnapshot>(() => {
    const activeTask = this.activeSanctuaryTask();
    if (this.isPomodoroRunning() && activeTask) {
      return {
        mode: 'pomodoro',
        eyebrow: 'Enfoque en curso',
        title: activeTask.titulo,
        subtitle: `${activeTask.pomodorosCompletados ?? 0}/${activeTask.pomodorosEstimados} ciclos · Santuario activo`,
        actionLabel: 'Volver al enfoque',
        actionRoute: '/sanctuary',
        icon: 'timer',
        focusTaskId: activeTask.id,
      };
    }

    const todayAgenda = this.todayAgendaSnapshot();
    const blocks = this.todayBlocksSummary();

    if (todayAgenda?.diaCerrado) {
      return {
        mode: 'closed',
        eyebrow: 'Jornada cerrada',
        title: 'Día sellado con calma',
        subtitle:
          blocks.total > 0
            ? `${blocks.completed}/${blocks.total} bloques completados`
            : 'Reflexión nocturna registrada',
        actionLabel: 'Revisar Agenda',
        actionRoute: '/agenda',
        icon: 'nights_stay',
      };
    }

    const pendingItems = [...(todayAgenda?.items ?? [])]
      .filter((item) => !item.completado)
      .sort(compareAgendaItemsChronologically);

    if (pendingItems.length > 0) {
      const nowHHmm = getCurrentLocalHHmm();
      const nextItem =
        pendingItems.find((item) => normalizeSortTime(item) >= nowHHmm) ?? pendingItems[0];
      const formattedHour = nextItem.horaProgramada
        ? formatTimeDisplay(nextItem.horaProgramada, this.timeFormat())
        : PHASE_DISPLAY_LABEL[nextItem.faseDia];
      const typeLabel = ITEM_TYPE_LABEL[nextItem.tipo];
      const isFocus = nextItem.tipo === 'ENFOQUE';

      return {
        mode: 'upcoming',
        eyebrow: 'Próximo bloque',
        title: nextItem.titulo,
        subtitle: `${formattedHour} · ${typeLabel} · ${blocks.completed}/${blocks.total} hoy`,
        actionLabel: isFocus ? 'Iniciar enfoque' : 'Abrir Agenda',
        actionRoute: isFocus ? '/sanctuary' : '/agenda',
        icon: isFocus
          ? 'play_circle'
          : nextItem.tipo === 'RUTINA'
            ? 'spa'
            : 'notifications_active',
        focusTaskId: isFocus ? nextItem.itemId : undefined,
      };
    }

    if (blocks.total > 0) {
      return {
        mode: 'done',
        eyebrow: 'Jornada al día',
        title: 'Bloques de hoy completados',
        subtitle: `${blocks.total}/${blocks.total} completados · Listo para cierre nocturno`,
        actionLabel: 'Cerrar el día',
        actionRoute: '/agenda',
        icon: 'task_alt',
      };
    }

    if (activeTask && !activeTask.completada) {
      return {
        mode: 'upcoming',
        eyebrow: 'Foco listo en Santuario',
        title: activeTask.titulo,
        subtitle: `${activeTask.pomodorosCompletados ?? 0}/${activeTask.pomodorosEstimados} ciclos · Sin bloques horarios hoy`,
        actionLabel: 'Retomar enfoque',
        actionRoute: '/sanctuary',
        icon: 'play_circle',
        focusTaskId: activeTask.id,
      };
    }

    return {
      mode: 'empty',
      eyebrow: 'Hoy disponible',
      title: 'Sin bloques planificados',
      subtitle: 'Agenda tus bloques prioritarios para sostener tu ritmo hoy',
      actionLabel: 'Planificar hoy',
      actionRoute: '/agenda',
      icon: 'event_available',
    };
  });

  readonly weekPulse = computed<DashboardWeekPulse>(() => {
    const today = this.todayIso();
    const monday = getMondayIsoDate(today);
    const sunday = shiftIsoDate(monday, 6);

    const byDate = new Map<string, { completed: number; total: number; closed: boolean }>();
    const absorb = (list: readonly HistorialDia[]) => {
      for (const entry of list) {
        if (entry.fecha < monday || entry.fecha > sunday) continue;
        byDate.set(entry.fecha, {
          completed: entry.itemsCompletados,
          total: entry.itemsTotales,
          closed: entry.diaCerrado,
        });
      }
    };

    absorb(this.historial());
    absorb(this.weekHistorial());

    const todayAgenda = this.todayAgendaSnapshot();
    const habitsTodayDone = this.habitsTodaySummary().completed;
    if (todayAgenda && todayAgenda.fecha >= monday && todayAgenda.fecha <= sunday) {
      const existing = byDate.get(todayAgenda.fecha);
      const total = Math.max(existing?.total ?? 0, todayAgenda.items.length);
      const completed = Math.max(
        existing?.completed ?? 0,
        todayAgenda.items.filter((i) => Boolean(i.completado)).length
      );
      byDate.set(todayAgenda.fecha, {
        completed,
        total,
        closed: Boolean(existing?.closed || todayAgenda.diaCerrado),
      });
    }

    let completedBlocks = 0;
    let totalBlocks = 0;
    let closedDays = 0;
    let scheduledDays = 0;
    const days: DashboardWeekDayDot[] = [];

    for (let i = 0; i < 7; i++) {
      const fecha = shiftIsoDate(monday, i);
      const day = byDate.get(fecha);
      const isToday = fecha === today;
      const completed = day?.completed ?? 0;
      const total = day?.total ?? 0;
      const closed = Boolean(day?.closed);

      completedBlocks += completed;
      totalBlocks += total;
      if (closed) closedDays++;
      if (total > 0 || closed) scheduledDays++;

      let status: TrackerDayStatus = 'empty';
      if (closed) {
        status = 'closed';
      } else if (completed > 0 || total > 0 || (isToday && habitsTodayDone > 0)) {
        status = 'active';
      }

      days.push({
        fecha,
        shortLabel: MONDAY_FIRST_INITIALS[i],
        dayNumber: parseLocalIso(fecha).getDate(),
        isToday,
        status,
        completed,
        total,
      });
    }

    const completionPercent =
      totalBlocks > 0 ? Math.min(100, Math.round((completedBlocks / totalBlocks) * 100)) : 0;

    return {
      rangeLabel: `${formatShortDayMonth(monday)} – ${formatShortDayMonth(sunday)}`,
      completedBlocks,
      totalBlocks,
      completionPercent,
      closedDays,
      scheduledDays,
      days,
    };
  });

  readonly trackerDays = computed<readonly TrackerDayCell[]>(() => {
    const days = this.selectedRange();
    const today = this.todayIso();
    const byDate = new Map<string, HistorialDia>();
    for (const entry of this.historial()) {
      byDate.set(entry.fecha, entry);
    }

    const todayAgenda = this.todayAgendaSnapshot();
    const habitsTodayDone = this.habitsTodaySummary().completed;

    const cells: TrackerDayCell[] = [];
    for (let offset = -(days - 1); offset <= 0; offset++) {
      const fecha = shiftIsoDate(today, offset);
      const dateObj = parseLocalIso(fecha);
      const entry = byDate.get(fecha);
      const isToday = fecha === today;

      let closed = Boolean(entry?.diaCerrado);
      let itemsCompletados = entry?.itemsCompletados ?? 0;
      let itemsTotales = entry?.itemsTotales ?? 0;
      let reflexionesCount = entry?.reflexiones?.length ?? 0;

      if (isToday && todayAgenda) {
        closed = closed || todayAgenda.diaCerrado;
        if (todayAgenda.items.length > itemsTotales) {
          itemsTotales = todayAgenda.items.length;
          itemsCompletados = Math.max(
            itemsCompletados,
            todayAgenda.items.filter((i) => Boolean(i.completado)).length
          );
        }
        if ((todayAgenda.reflexiones?.length ?? 0) > reflexionesCount) {
          reflexionesCount = todayAgenda.reflexiones?.length ?? 0;
        }
      }

      let status: TrackerDayStatus = 'empty';
      if (closed) {
        status = 'closed';
      } else if (itemsCompletados > 0 || itemsTotales > 0 || (isToday && habitsTodayDone > 0)) {
        status = 'active';
      }

      let completionPercent = 0;
      if (itemsTotales > 0) {
        completionPercent = Math.min(100, Math.round((itemsCompletados / itemsTotales) * 100));
      } else if (status === 'closed') {
        completionPercent = 100;
      } else if (status === 'active') {
        completionPercent = Math.max(25, this.habitsTodaySummary().percent);
      }

      cells.push({
        fecha,
        weekdayShort: WEEKDAY_INITIALS[dateObj.getDay()],
        dayNumber: dateObj.getDate(),
        fullLabel: formatEditorialDate(fecha),
        isToday,
        status,
        itemsCompletados,
        itemsTotales,
        completionPercent,
        reflexionesCount,
      });
    }

    return cells;
  });

  readonly closedDaysCount = computed(
    () => this.trackerDays().filter((cell) => cell.status === 'closed').length
  );

  readonly activeDaysCount = computed(
    () => this.trackerDays().filter((cell) => cell.status !== 'empty').length
  );

  readonly averageCompletionPercent = computed(() => {
    const activeCells = this.trackerDays().filter((cell) => cell.status !== 'empty');
    if (activeCells.length === 0) return 0;
    const total = activeCells.reduce((sum, cell) => sum + cell.completionPercent, 0);
    return Math.round(total / activeCells.length);
  });

  readonly currentStreakDays = computed(() => {
    const cells = this.trackerDays();
    let streak = 0;
    let idx = cells.length - 1;

    // If today has no logged activity yet, still count consecutive days ending yesterday.
    if (idx >= 0 && cells[idx].isToday && cells[idx].status === 'empty') {
      idx--;
    }

    while (idx >= 0 && cells[idx].status !== 'empty') {
      streak++;
      idx--;
    }

    return streak;
  });

  readonly bestStreakDays = computed(() => {
    let best = 0;
    let run = 0;
    for (const cell of this.trackerDays()) {
      if (cell.status !== 'empty') {
        run++;
        if (run > best) best = run;
      } else {
        run = 0;
      }
    }
    return best;
  });

  /** Real time-of-day completion breakdown (Mañana · Tarde · Noche) across the selected window. */
  readonly phasePerformance = computed<readonly PhasePerformanceMetric[]>(() => {
    const today = this.todayIso();
    const desde = shiftIsoDate(today, -(this.selectedRange() - 1));
    const itemsByDate = new Map<string, readonly AgendaItem[]>();

    for (const entry of this.historial()) {
      if (entry.fecha >= desde && entry.fecha <= today && entry.items?.length) {
        itemsByDate.set(entry.fecha, entry.items);
      }
    }
    for (const entry of this.weekHistorial()) {
      if (entry.fecha >= desde && entry.fecha <= today && entry.items?.length) {
        const existing = itemsByDate.get(entry.fecha);
        if (!existing || entry.items.length >= existing.length) {
          itemsByDate.set(entry.fecha, entry.items);
        }
      }
    }

    const todayAgenda = this.todayAgendaSnapshot();
    if (todayAgenda && todayAgenda.items.length > 0) {
      itemsByDate.set(todayAgenda.fecha, todayAgenda.items);
    }

    const totals: Record<FaseDia, { completed: number; total: number }> = {
      MANANA: { completed: 0, total: 0 },
      TARDE: { completed: 0, total: 0 },
      NOCHE: { completed: 0, total: 0 },
    };

    for (const items of itemsByDate.values()) {
      for (const item of items) {
        const bucket = totals[item.faseDia] ?? totals.MANANA;
        bucket.total++;
        if (item.completado) bucket.completed++;
      }
    }

    const rawMetrics = PHASE_META.map((meta) => {
      const { completed, total } = totals[meta.id];
      const percent = total > 0 ? Math.round((completed / total) * 100) : 0;
      return {
        phase: meta.id,
        label: meta.label,
        icon: meta.icon,
        completed,
        total,
        percent,
      };
    });

    const activeMetrics = rawMetrics.filter((m) => m.completed > 0);
    const bestMetric =
      activeMetrics.length > 0
        ? [...activeMetrics].sort((a, b) => b.percent - a.percent || b.completed - a.completed)[0]
        : null;

    return rawMetrics.map((m) => ({
      ...m,
      isPeak:
        bestMetric !== null &&
        m.completed > 0 &&
        m.percent === bestMetric.percent &&
        m.completed === bestMetric.completed,
    }));
  });

  readonly journalEntries = computed<readonly JournalDayEntry[]>(() => {
    const entries: JournalDayEntry[] = [];
    for (const day of this.historial()) {
      if (day.reflexiones.length === 0) continue;
      entries.push({
        fecha: day.fecha,
        formattedDate: formatEditorialDate(day.fecha),
        reflexiones: day.reflexiones,
        itemsCompletados: day.itemsCompletados,
        itemsTotales: day.itemsTotales,
      });
    }

    const todayAgenda = this.todayAgendaSnapshot();
    if (
      todayAgenda &&
      (todayAgenda.reflexiones?.length ?? 0) > 0 &&
      !entries.some((e) => e.fecha === todayAgenda.fecha)
    ) {
      entries.push({
        fecha: todayAgenda.fecha,
        formattedDate: formatEditorialDate(todayAgenda.fecha),
        reflexiones: todayAgenda.reflexiones ?? [],
        itemsCompletados: todayAgenda.items.filter((i) => Boolean(i.completado)).length,
        itemsTotales: todayAgenda.items.length,
      });
    }

    return entries.sort((a, b) => b.fecha.localeCompare(a.fecha));
  });

  loadRange(rangeDays: HistoryRangeDays = this.selectedRange()): Observable<HistorialDia[]> {
    const hasCachedRange = this.historial().length > 0 && this.selectedRange() === rangeDays;
    this.selectedRange.set(rangeDays);
    if (!this.agendaGateway) {
      return of([]);
    }

    const seq = ++this.historySeq;
    const hasta = this.todayIso();
    const desde = shiftIsoDate(hasta, -(rangeDays - 1));
    if (!hasCachedRange) {
      this.isLoadingHistory.set(true);
    }

    return this.agendaGateway.getHistorial(desde, hasta).pipe(
      tap((items) => {
        if (seq !== this.historySeq) return;
        this.historial.set(items);
        this.isLoadingHistory.set(false);
      }),
      catchError(() => {
        if (seq === this.historySeq) {
          this.isLoadingHistory.set(false);
        }
        return of([]);
      })
    );
  }

  loadCurrentWeek(): Observable<HistorialDia[]> {
    if (!this.agendaGateway) {
      return of([]);
    }

    const seq = ++this.weekSeq;
    const monday = getMondayIsoDate(this.todayIso());
    const sunday = shiftIsoDate(monday, 6);

    return this.agendaGateway.getHistorial(monday, sunday).pipe(
      tap((items) => {
        if (seq !== this.weekSeq) return;
        this.weekHistorial.set(items);
      }),
      catchError(() => of([]))
    );
  }

  hydrateDashboard(): void {
    this.agendaService.loadAll(this.todayIso()).subscribe();
    this.tareaService.cargarTareas().subscribe();
    this.ideaInboxService.loadPending().subscribe();
    this.loadRange(this.selectedRange()).subscribe();
    this.loadCurrentWeek().subscribe();
  }
}
