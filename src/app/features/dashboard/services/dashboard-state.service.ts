import { Injectable, computed, inject, signal } from '@angular/core';
import { Observable, of } from 'rxjs';
import { catchError, tap } from 'rxjs/operators';
import { HistorialDia } from '../../../core/models/agenda.model';
import { AgendaGatewayPort } from '../../../core/ports/agenda.gateway';
import {
  AgendaService,
  formatLocalIsoDate,
  shiftIsoDate,
} from '../../../core/services/agenda.service';
import { LayoutService } from '../../../core/services/layout.service';
import { TareaEnfoqueService } from '../../../core/services/tarea-enfoque.service';
import {
  HarmonyPillar,
  HistoryRangeDays,
  JournalDayEntry,
  RealHarmonySnapshot,
  TrackerDayCell,
  TrackerDayStatus,
  formatDashboardDuration,
} from '../models/dashboard.model';

const WEEKDAY_INITIALS = ['D', 'L', 'M', 'X', 'J', 'V', 'S'] as const;

function parseLocalIso(iso: string): Date {
  const [y, m, d] = iso.split('-').map(Number);
  return new Date(y, (m || 1) - 1, d || 1);
}

function formatEditorialDate(iso: string): string {
  const raw = parseLocalIso(iso).toLocaleDateString('es-ES', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
  });
  return raw.charAt(0).toUpperCase() + raw.slice(1);
}

@Injectable({
  providedIn: 'root',
})
export class DashboardStateService {
  private readonly agendaGateway = inject(AgendaGatewayPort, { optional: true });
  private readonly agendaService = inject(AgendaService);
  private readonly tareaService = inject(TareaEnfoqueService);
  private readonly layoutService = inject(LayoutService);

  private historySeq = 0;

  readonly selectedRange = signal<HistoryRangeDays>(14);
  readonly historial = signal<HistorialDia[]>([]);
  readonly isLoadingHistory = signal<boolean>(false);

  readonly activeSanctuaryTask = this.tareaService.tareaActiva;
  readonly isPomodoroRunning = this.tareaService.isPomodoroActivo;
  readonly focusMinutesPerCycle = this.layoutService.focusMinutes;
  readonly focusTasks = this.tareaService.tareas;
  readonly pendingFocusTasks = this.tareaService.tareasPendientes;
  readonly todayRoutines = this.agendaService.rutinas;
  readonly pendingRemindersCount = computed(() => this.agendaService.pendingRecordatorios().length);

  readonly todayIso = computed(() => formatLocalIsoDate(new Date()));

  readonly habitsTodaySummary = computed(() => {
    const list = this.todayRoutines();
    const total = list.length;
    const completed = list.filter((r) => (r.seriesCompletadasHoy ?? 0) >= r.seriesTotales).length;
    const percent = total > 0 ? Math.round((completed / total) * 100) : 0;
    return { completed, total, percent };
  });

  readonly focusSummary = computed(() => {
    const all = this.focusTasks();
    const completedCycles = all.reduce((sum, t) => sum + (t.pomodorosCompletados ?? 0), 0);
    const estimatedCycles = all.reduce((sum, t) => sum + Math.max(1, t.pomodorosEstimados), 0);
    const completedTasksCount = all.filter((t) => Boolean(t.completada)).length;
    const percent =
      estimatedCycles > 0 ? Math.min(100, Math.round((completedCycles / estimatedCycles) * 100)) : 0;
    const totalFocusMinutes = completedCycles * this.focusMinutesPerCycle();
    return {
      completedCycles,
      estimatedCycles,
      completedTasksCount,
      totalTasksCount: all.length,
      percent,
      totalFocusMinutes,
    };
  });

  readonly trackerDays = computed<readonly TrackerDayCell[]>(() => {
    const days = this.selectedRange();
    const today = this.todayIso();
    const byDate = new Map<string, HistorialDia>();
    for (const entry of this.historial()) {
      byDate.set(entry.fecha, entry);
    }

    const todayAgenda = this.agendaService.agenda();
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

      if (isToday && todayAgenda.fecha === today) {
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

      cells.push({
        fecha,
        weekdayShort: WEEKDAY_INITIALS[dateObj.getDay()],
        dayNumber: dateObj.getDate(),
        fullLabel: formatEditorialDate(fecha),
        isToday,
        status,
        itemsCompletados,
        itemsTotales,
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

    const todayAgenda = this.agendaService.agenda();
    if (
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

  readonly harmonySnapshot = computed<RealHarmonySnapshot>(() => {
    const rangeDays = this.selectedRange();
    const focus = this.focusSummary();
    const habits = this.habitsTodaySummary();
    const closedCount = this.closedDaysCount();
    const closurePercent = Math.round((closedCount / rangeDays) * 100);

    const activeWeights: number[] = [];
    if (focus.totalTasksCount > 0) activeWeights.push(focus.percent);
    if (habits.total > 0) activeWeights.push(habits.percent);
    activeWeights.push(closurePercent);

    const harmonyScore =
      activeWeights.length > 0
        ? Math.round(activeWeights.reduce((sum, v) => sum + v, 0) / activeWeights.length)
        : 0;

    const pillars: HarmonyPillar[] = [
      {
        id: 'focus',
        label: 'Enfoque profundo',
        detail: `${formatDashboardDuration(focus.totalFocusMinutes)} · ${focus.completedCycles}/${focus.estimatedCycles} ciclos`,
        value: focus.percent,
        icon: 'timer',
        color: 'tertiary',
      },
      {
        id: 'habits',
        label: 'Micro-hábitos hoy',
        detail: `${habits.completed}/${habits.total} hábitos cumplidos`,
        value: habits.percent,
        icon: 'spa',
        color: 'primary',
      },
      {
        id: 'closures',
        label: 'Cierres nocturnos',
        detail: `${closedCount} de ${rangeDays} días sellados`,
        value: closurePercent,
        icon: 'nights_stay',
        color: 'secondary',
      },
    ];

    const caption =
      rangeDays === 7
        ? 'Pulso real de los últimos 7 días.'
        : rangeDays === 14
          ? 'Constancia acumulada de los últimos 14 días.'
          : 'Perspectiva real del último mes (30 días).';

    return {
      rangeDays,
      harmonyScore,
      caption,
      pillars,
    };
  });

  loadRange(rangeDays: HistoryRangeDays = this.selectedRange()): Observable<HistorialDia[]> {
    this.selectedRange.set(rangeDays);
    if (!this.agendaGateway) {
      return of([]);
    }

    const seq = ++this.historySeq;
    const hasta = this.todayIso();
    const desde = shiftIsoDate(hasta, -(rangeDays - 1));
    this.isLoadingHistory.set(true);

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

  hydrateDashboard(): void {
    this.agendaService.loadAll(this.todayIso()).subscribe();
    this.tareaService.cargarTareas().subscribe();
    this.loadRange(this.selectedRange()).subscribe();
  }
}
