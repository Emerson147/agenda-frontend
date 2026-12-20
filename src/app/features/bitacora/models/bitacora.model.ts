import { AgendaItem, ReflexionDiaria, TipoItemAgenda } from '../../../core/models/agenda.model';

export type BitacoraRangeDays = 30 | 90 | 180 | 365;

export type BitacoraFilterMode = 'all' | 'reflections' | 'closed' | 'incomplete';

export type HeatmapIntensity = 0 | 1 | 2 | 3 | 4;

export interface HeatmapCell {
  readonly fecha: string;
  readonly dayNumber: number;
  readonly formattedDate: string;
  readonly shortDate: string;
  readonly isToday: boolean;
  readonly isOutsideWindow: boolean;
  readonly isSelected: boolean;
  readonly diaCerrado: boolean;
  readonly itemsCompletados: number;
  readonly itemsTotales: number;
  readonly completionPercent: number;
  readonly reflexionesCount: number;
  readonly intensity: HeatmapIntensity;
}

export interface HeatmapWeekColumn {
  readonly mondayIso: string;
  readonly monthLabel: string | null;
  readonly days: readonly HeatmapCell[];
}

export interface BitacoraDayRecord {
  readonly fecha: string;
  readonly formattedDate: string;
  readonly shortDate: string;
  readonly weekdayLabel: string;
  readonly isToday: boolean;
  readonly diaCerrado: boolean;
  readonly itemsCompletados: number;
  readonly itemsTotales: number;
  readonly completionPercent: number;
  readonly reflexiones: readonly ReflexionDiaria[];
  readonly items: readonly AgendaItem[];
  readonly intensity: HeatmapIntensity;
}

export interface BitacoraTypeMetric {
  readonly tipo: TipoItemAgenda;
  readonly label: string;
  readonly icon: string;
  readonly completed: number;
  readonly total: number;
  readonly percent: number;
}

export interface BitacoraMonthMetric {
  readonly monthKey: string;
  readonly label: string;
  readonly shortLabel: string;
  readonly activeDays: number;
  readonly closedDays: number;
  readonly totalDays: number;
  readonly averagePercent: number;
  readonly isPeak: boolean;
}

export interface BitacoraWeekdayMetric {
  readonly index: number; // 0 = Monday ... 6 = Sunday
  readonly shortLabel: string;
  readonly fullLabel: string;
  readonly activeDays: number;
  readonly closedDays: number;
  readonly totalDays: number;
  readonly percent: number;
  readonly isPeak: boolean;
}

export interface BitacoraPeriodSummary {
  readonly rangeDays: BitacoraRangeDays;
  readonly rangeLabel: string;
  readonly startIso: string;
  readonly endIso: string;
  readonly closedDays: number;
  readonly activeDays: number;
  readonly currentStreakDays: number;
  readonly bestStreakDays: number;
  readonly totalBlocksCompleted: number;
  readonly totalBlocksScheduled: number;
  readonly averageCompletionPercent: number;
  readonly reflectionsDaysCount: number;
  readonly totalReflectionsCount: number;
  readonly peakMonthLabel: string | null;
  readonly monthlyTrendLabel: string | null;
  readonly peakWeekdayLabel: string | null;
}

export interface BitacoraFilterCounts {
  readonly all: number;
  readonly reflections: number;
  readonly closed: number;
  readonly incomplete: number;
}
