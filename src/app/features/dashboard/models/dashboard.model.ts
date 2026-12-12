export type CicloPeriodo = 'semana' | 'lunar' | 'estacion' | 'anual';
export type TaskFilter = 'all' | 'pending' | 'completed';

export interface DashboardTask {
  readonly id: string;
  readonly title: string;
  readonly pomodoros: number;
  readonly pomodorosCompleted: number;
  readonly completed: boolean;
}

export interface SolarRitual {
  readonly id: 'alba' | 'meridiano' | 'ocaso';
  readonly label: string;
  readonly window: string;
  readonly habitSummary: string;
  readonly icon: string;
  readonly priorDays: readonly boolean[];
  readonly completedToday: boolean;
}

export interface HarmonyPillar {
  readonly id: string;
  readonly label: string;
  readonly detail: string;
  readonly value: number;
  readonly icon: string;
  readonly color: 'primary' | 'secondary' | 'tertiary';
}

export interface StudyBarPoint {
  readonly id: string;
  readonly label: string;
  readonly fullLabel: string;
  readonly minutes: number;
  readonly blocks: number;
  readonly isCurrent?: boolean;
}

export interface PeriodAnalyticsSnapshot {
  readonly periodo: CicloPeriodo;
  readonly harmonyScore: number;
  readonly harmonyCaption: string;
  readonly pillars: readonly HarmonyPillar[];
  readonly studySeries: readonly StudyBarPoint[];
  readonly totalStudyMinutes: number;
  readonly totalBlocks: number;
  readonly protectedHours: number;
  readonly calmStreakDays: number;
}

export interface PeriodBaseline {
  readonly caption: string;
  readonly baseDeepFocus: number;
  readonly baseBreaks: number;
  readonly baseNightClose: number;
  readonly protectedHours: number;
  readonly calmStreakDays: number;
  readonly studySeries: readonly StudyBarPoint[];
  readonly breakDetail: string;
  readonly nightDetail: string;
}

export interface CircadianGreeting {
  readonly greeting: string;
  readonly phrase: string;
  readonly icon: string;
  readonly phase: string;
}

export function formatDashboardDuration(minutes: number): string {
  if (minutes < 60) return `${minutes}m`;
  const hours = Math.floor(minutes / 60);
  const rem = minutes % 60;
  return rem > 0 ? `${hours}h ${rem}m` : `${hours}h`;
}
