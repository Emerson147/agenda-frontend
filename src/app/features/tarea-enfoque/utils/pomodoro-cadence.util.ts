import { TipoCiclo } from '../../../core/models/tarea-enfoque.model';

export type CycleMode = 'FOCUS' | 'SHORT_BREAK' | 'LONG_BREAK';

export const FOCUS_BLOCKS_PER_LONG_BREAK = 4;

export interface CycleTransitionResult {
  readonly nextMode: CycleMode;
  readonly nextSessionFocusCount: number;
  readonly notice: string;
}

/**
 * Resolves the next Pomodoro phase following the canonical rhythm:
 * FOCUS -> SHORT_BREAK (blocks 1..3), FOCUS -> LONG_BREAK (every 4th block),
 * SHORT_BREAK / LONG_BREAK -> FOCUS.
 */
export function resolveNextCycleTransition(
  completedMode: CycleMode,
  sessionFocusCount: number,
  taskGoalReached = false,
  longBreakInterval = FOCUS_BLOCKS_PER_LONG_BREAK
): CycleTransitionResult {
  if (completedMode === 'FOCUS') {
    const interval = Math.max(2, Math.floor(longBreakInterval));
    const nextCount = Math.max(0, sessionFocusCount) + 1;
    const isLongBreak = nextCount % interval === 0;
    const nextMode: CycleMode = isLongBreak ? 'LONG_BREAK' : 'SHORT_BREAK';

    if (taskGoalReached) {
      return {
        nextMode,
        nextSessionFocusCount: nextCount,
        notice: isLongBreak
          ? `Meta de ciclos alcanzada tras ${interval} enfoques. Pausa larga lista o marca la tarea como completada.`
          : 'Meta de ciclos alcanzada. Pausa corta lista o marca la tarea como completada.',
      };
    }

    return {
      nextMode,
      nextSessionFocusCount: nextCount,
      notice: isLongBreak
        ? `${interval} bloques de enfoque completados. Pausa larga lista para descansar.`
        : 'Enfoque completado. Pausa corta lista para respirar.',
    };
  }

  return {
    nextMode: 'FOCUS',
    nextSessionFocusCount: Math.max(0, sessionFocusCount),
    notice: 'Pausa finalizada. Listo para el siguiente bloque de enfoque.',
  };
}

/**
 * Infers the UI cycle mode from the backend active-cycle payload on F5 recovery.
 */
export function resolveRecoveredCycleMode(
  tipo: TipoCiclo | undefined,
  duracionMinutos: number | undefined,
  longBreakMinutes: number
): CycleMode {
  if (tipo === 'DESCANSO_LARGO') return 'LONG_BREAK';
  if (tipo === 'DESCANSO_CORTO') return 'SHORT_BREAK';
  if (tipo === 'RECESO') {
    if (typeof duracionMinutos === 'number' && duracionMinutos >= longBreakMinutes) {
      return 'LONG_BREAK';
    }
    return 'SHORT_BREAK';
  }
  return 'FOCUS';
}

export function resolveStartActionLabel(mode: CycleMode): string {
  if (mode === 'SHORT_BREAK') return 'Iniciar pausa corta';
  if (mode === 'LONG_BREAK') return 'Iniciar pausa larga';
  return 'Iniciar enfoque';
}
