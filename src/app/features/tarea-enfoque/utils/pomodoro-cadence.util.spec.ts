import {
  resolveNextCycleTransition,
  resolveRecoveredCycleMode,
  resolveStartActionLabel,
} from './pomodoro-cadence.util';

describe('pomodoro-cadence.util', () => {
  it('transitions FOCUS -> SHORT_BREAK for blocks 1..3 and FOCUS -> LONG_BREAK on every 4th block', () => {
    const first = resolveNextCycleTransition('FOCUS', 0);
    expect(first.nextMode).toBe('SHORT_BREAK');
    expect(first.nextSessionFocusCount).toBe(1);

    const third = resolveNextCycleTransition('FOCUS', 2);
    expect(third.nextMode).toBe('SHORT_BREAK');
    expect(third.nextSessionFocusCount).toBe(3);

    const fourth = resolveNextCycleTransition('FOCUS', 3);
    expect(fourth.nextMode).toBe('LONG_BREAK');
    expect(fourth.nextSessionFocusCount).toBe(4);
    expect(fourth.notice).toContain('Pausa larga');
  });

  it('transitions both SHORT_BREAK and LONG_BREAK back to FOCUS preserving session count', () => {
    const afterShort = resolveNextCycleTransition('SHORT_BREAK', 2);
    expect(afterShort.nextMode).toBe('FOCUS');
    expect(afterShort.nextSessionFocusCount).toBe(2);

    const afterLong = resolveNextCycleTransition('LONG_BREAK', 4);
    expect(afterLong.nextMode).toBe('FOCUS');
    expect(afterLong.nextSessionFocusCount).toBe(4);
  });

  it('includes task-goal completion guidance when taskGoalReached is true', () => {
    const reached = resolveNextCycleTransition('FOCUS', 1, true);
    expect(reached.nextMode).toBe('SHORT_BREAK');
    expect(reached.notice).toContain('Meta de ciclos alcanzada');
  });

  it('recovers LONG_BREAK vs SHORT_BREAK accurately from backend RECESO duration', () => {
    expect(resolveRecoveredCycleMode('ENFOQUE', 25, 15)).toBe('FOCUS');
    expect(resolveRecoveredCycleMode('RECESO', 5, 15)).toBe('SHORT_BREAK');
    expect(resolveRecoveredCycleMode('RECESO', 15, 15)).toBe('LONG_BREAK');
  });

  it('supports configurable long-break intervals (e.g. every 3 focus blocks)', () => {
    const second = resolveNextCycleTransition('FOCUS', 1, false, 3);
    expect(second.nextMode).toBe('SHORT_BREAK');

    const third = resolveNextCycleTransition('FOCUS', 2, false, 3);
    expect(third.nextMode).toBe('LONG_BREAK');
    expect(third.notice).toContain('3 bloques');
  });

  it('returns mode-specific start button labels', () => {
    expect(resolveStartActionLabel('FOCUS')).toBe('Iniciar enfoque');
    expect(resolveStartActionLabel('SHORT_BREAK')).toBe('Iniciar pausa corta');
    expect(resolveStartActionLabel('LONG_BREAK')).toBe('Iniciar pausa larga');
  });
});
