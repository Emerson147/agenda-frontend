import { ReflexionDiaria } from '../../../core/models/agenda.model';
import { M3ProgressColor } from '../../../shared/ui';

export type HistoryRangeDays = 7 | 14 | 30;
export type TrackerDayStatus = 'closed' | 'active' | 'empty';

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
  readonly reflexionesCount: number;
}

export interface JournalDayEntry {
  readonly fecha: string;
  readonly formattedDate: string;
  readonly reflexiones: readonly ReflexionDiaria[];
  readonly itemsCompletados: number;
  readonly itemsTotales: number;
}

export interface HarmonyPillar {
  readonly id: 'focus' | 'habits' | 'closures';
  readonly label: string;
  readonly detail: string;
  readonly value: number;
  readonly icon: string;
  readonly color: M3ProgressColor;
}

export interface RealHarmonySnapshot {
  readonly rangeDays: HistoryRangeDays;
  readonly harmonyScore: number;
  readonly caption: string;
  readonly pillars: readonly HarmonyPillar[];
}

export function formatDashboardDuration(totalMinutes: number): string {
  const safeMinutes = Math.max(0, Math.round(totalMinutes));
  const hours = Math.floor(safeMinutes / 60);
  const mins = safeMinutes % 60;
  if (hours === 0) return `${mins}m`;
  if (mins === 0) return `${hours}h`;
  return `${hours}h ${mins}m`;
}
