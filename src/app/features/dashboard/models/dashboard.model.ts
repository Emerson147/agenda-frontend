import { FaseDia, ReflexionDiaria } from '../../../core/models/agenda.model';

export type HistoryRangeDays = 7 | 14 | 30;
export type TrackerDayStatus = 'closed' | 'active' | 'empty';
export type DashboardNowMode = 'pomodoro' | 'upcoming' | 'done' | 'closed' | 'empty';

export interface CircadianGreeting {
  readonly greeting: string;
  readonly phrase: string;
  readonly icon: string;
  readonly phase: string;
}

export interface TrackerDayCell {
  readonly fecha: string;
  readonly weekdayShort: string;
  readonly dayNumber: number;
  readonly fullLabel: string;
  readonly isToday: boolean;
  readonly status: TrackerDayStatus;
  readonly itemsCompletados: number;
  readonly itemsTotales: number;
  readonly completionPercent: number;
  readonly reflexionesCount: number;
}

export interface DashboardNowSnapshot {
  readonly mode: DashboardNowMode;
  readonly eyebrow: string;
  readonly title: string;
  readonly subtitle: string;
  readonly actionLabel: string;
  readonly actionRoute: '/sanctuary' | '/agenda';
  readonly icon: string;
  readonly focusTaskId?: string;
}

export interface DashboardWeekDayDot {
  readonly fecha: string;
  readonly shortLabel: string;
  readonly dayNumber: number;
  readonly isToday: boolean;
  readonly status: TrackerDayStatus;
  readonly completed: number;
  readonly total: number;
}

export interface DashboardWeekPulse {
  readonly rangeLabel: string;
  readonly completedBlocks: number;
  readonly totalBlocks: number;
  readonly completionPercent: number;
  readonly closedDays: number;
  readonly scheduledDays: number;
  readonly days: readonly DashboardWeekDayDot[];
}

export interface DashboardTodayBlocksSummary {
  readonly completed: number;
  readonly total: number;
  readonly percent: number;
  readonly diaCerrado: boolean;
}

export interface HabitProgressItem {
  readonly id: string;
  readonly titulo: string;
  readonly completedSeries: number;
  readonly totalSeries: number;
  readonly percent: number;
  readonly isCompleted: boolean;
  readonly scheduleLabel: string;
}

export interface PhasePerformanceMetric {
  readonly phase: FaseDia;
  readonly label: string;
  readonly icon: string;
  readonly completed: number;
  readonly total: number;
  readonly percent: number;
  readonly isPeak: boolean;
}

export interface JournalDayEntry {
  readonly fecha: string;
  readonly formattedDate: string;
  readonly reflexiones: readonly ReflexionDiaria[];
  readonly itemsCompletados: number;
  readonly itemsTotales: number;
}

export function formatDashboardDuration(totalMinutes: number): string {
  const safeMinutes = Math.max(0, Math.round(totalMinutes));
  const hours = Math.floor(safeMinutes / 60);
  const mins = safeMinutes % 60;
  if (hours === 0) return `${mins}m`;
  if (mins === 0) return `${hours}h`;
  return `${hours}h ${mins}m`;
}
