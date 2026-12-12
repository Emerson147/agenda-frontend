import { DOCUMENT } from '@angular/common';
import { Injectable, computed, inject, signal } from '@angular/core';
import { readJsonStorage, writeJsonStorage } from '../../../core/adapters/storage.helper';
import { LayoutService } from '../../../core/services/layout.service';
import { TareaEnfoqueService } from '../../../core/services/tarea-enfoque.service';
import {
  DASHBOARD_PERIOD_BASELINES,
  DEFAULT_DASHBOARD_TASKS,
  DEFAULT_SOLAR_RITUALS,
} from '../data/dashboard-presets.data';
import {
  CicloPeriodo,
  DashboardTask,
  HarmonyPillar,
  PeriodAnalyticsSnapshot,
  SolarRitual,
  TaskFilter,
  formatDashboardDuration,
} from '../models/dashboard.model';

interface StoredDashboardPrefs {
  tasks?: DashboardTask[];
  ritualsToday?: Partial<Record<SolarRitual['id'], boolean>>;
}

const DASHBOARD_STORAGE_KEY = 'santuario:dashboard-prefs';

@Injectable({
  providedIn: 'root',
})
export class DashboardStateService {
  private readonly document = inject(DOCUMENT);
  private readonly layoutService = inject(LayoutService);
  private readonly tareaService = inject(TareaEnfoqueService);
  private readonly stored = readJsonStorage<StoredDashboardPrefs>(this.document, DASHBOARD_STORAGE_KEY);

  readonly selectedCiclo = signal<CicloPeriodo>('semana');
  readonly activeFilter = signal<TaskFilter>('all');
  readonly tasks = signal<DashboardTask[]>(this.readInitialTasks());
  readonly solarRituals = signal<SolarRitual[]>(this.readInitialRituals());

  readonly activeSanctuaryTask = this.tareaService.tareaActiva;
  readonly isPomodoroRunning = this.tareaService.isPomodoroActivo;
  readonly focusMinutesPerCycle = this.layoutService.focusMinutes;

  readonly filteredTasks = computed(() => {
    const filter = this.activeFilter();
    const list = this.tasks();
    if (filter === 'pending') return list.filter((t) => !t.completed);
    if (filter === 'completed') return list.filter((t) => t.completed);
    return list;
  });

  readonly primaryFocusTask = computed<DashboardTask | null>(
    () => this.tasks().find((t) => !t.completed) ?? this.tasks()[0] ?? null
  );

  readonly completedTaskCount = computed(() => this.tasks().filter((t) => t.completed).length);

  readonly totalPlannedCycles = computed(() =>
    this.tasks().reduce((sum, t) => sum + t.pomodoros, 0)
  );

  readonly completedCyclesToday = computed(() => {
    const taskCycles = this.tasks().reduce((sum, t) => sum + t.pomodorosCompleted, 0);
    const activeTask = this.activeSanctuaryTask();
    const activeExtra =
      activeTask && !this.tasks().some((t) => t.title === activeTask.titulo)
        ? (activeTask.pomodorosCompletados ?? 0)
        : 0;
    return taskCycles + activeExtra;
  });

  readonly totalPlannedMinutesToday = computed(
    () => this.totalPlannedCycles() * this.focusMinutesPerCycle()
  );

  readonly completedMinutesToday = computed(
    () => this.completedCyclesToday() * this.focusMinutesPerCycle()
  );

  readonly todayProgressPercent = computed(() => {
    const planned = this.totalPlannedCycles();
    if (planned === 0) return 0;
    return Math.min(100, Math.round((this.completedCyclesToday() / planned) * 100));
  });

  readonly ritualsCompletionPercent = computed(() => {
    const rituals = this.solarRituals();
    const totalSlots = rituals.length * 7;
    if (totalSlots === 0) return 0;
    const completedSlots = rituals.reduce(
      (sum, ritual) => sum + ritual.priorDays.filter(Boolean).length + (ritual.completedToday ? 1 : 0),
      0
    );
    return Math.round((completedSlots / totalSlots) * 100);
  });

  readonly completedRitualsToday = computed(
    () => this.solarRituals().filter((r) => r.completedToday).length
  );

  readonly periodSnapshot = computed<PeriodAnalyticsSnapshot>(() => {
    const periodo = this.selectedCiclo();
    const baseline = DASHBOARD_PERIOD_BASELINES[periodo];
    const todayMinutes = this.completedMinutesToday();
    const todayBlocks = this.completedCyclesToday();

    const studySeries = baseline.studySeries.map((point) => {
      if (!point.isCurrent) return point;
      if (periodo === 'semana') {
        return { ...point, minutes: todayMinutes, blocks: todayBlocks };
      }
      return {
        ...point,
        minutes: point.minutes + todayMinutes,
        blocks: point.blocks + todayBlocks,
      };
    });

    const totalStudyMinutes = studySeries.reduce((sum, p) => sum + p.minutes, 0);
    const totalBlocks = studySeries.reduce((sum, p) => sum + p.blocks, 0);

    const deepFocusValue = Math.min(
      100,
      Math.round(baseline.baseDeepFocus * 0.75 + this.todayProgressPercent() * 0.25)
    );
    const ritualsValue = this.ritualsCompletionPercent();
    const harmonyScore = Math.round(
      (deepFocusValue + ritualsValue + baseline.baseBreaks + baseline.baseNightClose) / 4
    );

    const ritualsCompletedTotal = this.solarRituals().reduce(
      (sum, r) => sum + r.priorDays.filter(Boolean).length + (r.completedToday ? 1 : 0),
      0
    );

    const pillars: HarmonyPillar[] = [
      {
        id: 'focus',
        label: 'Foco profundo',
        detail: `${formatDashboardDuration(totalStudyMinutes)} · ${totalBlocks} bloques`,
        value: deepFocusValue,
        icon: 'timer',
        color: 'tertiary',
      },
      {
        id: 'rituals',
        label: 'Rituales solares',
        detail: `${ritualsValue}% · ${ritualsCompletedTotal}/${this.solarRituals().length * 7} registros`,
        value: ritualsValue,
        icon: 'spa',
        color: 'primary',
      },
      {
        id: 'breaks',
        label: 'Pausas conscientes',
        detail: baseline.breakDetail,
        value: baseline.baseBreaks,
        icon: 'emoji_food_beverage',
        color: 'secondary',
      },
      {
        id: 'night',
        label: 'Cierre nocturno',
        detail: baseline.nightDetail,
        value: baseline.baseNightClose,
        icon: 'bedtime',
        color: 'tertiary',
      },
    ];

    return {
      periodo,
      harmonyScore,
      harmonyCaption: baseline.caption,
      pillars,
      studySeries,
      totalStudyMinutes,
      totalBlocks,
      protectedHours: baseline.protectedHours,
      calmStreakDays: baseline.calmStreakDays,
    };
  });

  setCiclo(periodo: CicloPeriodo): void {
    this.selectedCiclo.set(periodo);
  }

  setFilter(filter: TaskFilter): void {
    this.activeFilter.set(filter);
  }

  addTask(rawTitle: string, pomodoros: number): boolean {
    const title = rawTitle.trim();
    if (!title) return false;

    const cycles = Math.min(8, Math.max(1, Math.round(pomodoros)));
    const nextTask: DashboardTask = {
      id: `task-${Date.now()}`,
      title,
      pomodoros: cycles,
      pomodorosCompleted: 0,
      completed: false,
    };

    this.tasks.update((all) => [nextTask, ...all]);
    this.persistState();
    return true;
  }

  toggleTask(taskId: string): void {
    this.tasks.update((all) =>
      all.map((task) => {
        if (task.id !== taskId) return task;
        const completed = !task.completed;
        return {
          ...task,
          completed,
          pomodorosCompleted: completed ? task.pomodoros : 0,
        };
      })
    );
    this.persistState();
  }

  removeTask(taskId: string): void {
    this.tasks.update((all) => all.filter((task) => task.id !== taskId));
    this.persistState();
  }

  toggleRitualToday(ritualId: SolarRitual['id']): void {
    this.solarRituals.update((list) =>
      list.map((ritual) =>
        ritual.id === ritualId ? { ...ritual, completedToday: !ritual.completedToday } : ritual
      )
    );
    this.persistState();
  }

  private readInitialTasks(): DashboardTask[] {
    const saved = this.stored?.tasks;
    if (!Array.isArray(saved)) return [...DEFAULT_DASHBOARD_TASKS];

    return saved.filter(
      (item): item is DashboardTask =>
        !!item &&
        typeof item.id === 'string' &&
        typeof item.title === 'string' &&
        typeof item.pomodoros === 'number' &&
        item.pomodoros > 0 &&
        typeof item.pomodorosCompleted === 'number' &&
        typeof item.completed === 'boolean'
    );
  }

  private readInitialRituals(): SolarRitual[] {
    const overrides = this.stored?.ritualsToday;
    return DEFAULT_SOLAR_RITUALS.map((ritual) => ({
      ...ritual,
      completedToday:
        typeof overrides?.[ritual.id] === 'boolean' ? Boolean(overrides[ritual.id]) : ritual.completedToday,
    }));
  }

  private persistState(): void {
    const ritualsToday: Partial<Record<SolarRitual['id'], boolean>> = {};
    for (const ritual of this.solarRituals()) {
      ritualsToday[ritual.id] = ritual.completedToday;
    }

    writeJsonStorage<StoredDashboardPrefs>(this.document, DASHBOARD_STORAGE_KEY, {
      tasks: this.tasks(),
      ritualsToday,
    });
  }
}
