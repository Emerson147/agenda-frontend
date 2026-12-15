import { AgendaItem } from '../models/agenda.model';
import {
  detectScheduleConflict,
  findNextAvailableTimeInPhase,
  formatPhaseRange,
  formatTimeDisplay,
} from './time-format.util';

describe('time-format.util', () => {
  const occupied: AgendaItem[] = [
    {
      itemId: 'focus-1',
      tipo: 'ENFOQUE',
      titulo: 'Código puro sin IA',
      faseDia: 'TARDE',
      horaProgramada: '14:00',
    },
    {
      itemId: 'rec-1',
      tipo: 'RECORDATORIO',
      titulo: 'Tomar agua',
      faseDia: 'TARDE',
      horaProgramada: '16:00',
    },
  ];

  it('formats HH:mm in both 12h (AM/PM) and 24h modes cleanly', () => {
    expect(formatTimeDisplay('00:05', '12h')).toBe('12:05 am');
    expect(formatTimeDisplay('08:30', '12h')).toBe('8:30 am');
    expect(formatTimeDisplay('12:00', '12h')).toBe('12:00 pm');
    expect(formatTimeDisplay('14:00', '12h')).toBe('2:00 pm');
    expect(formatTimeDisplay('23:45', '12h')).toBe('11:45 pm');

    expect(formatTimeDisplay('00:05', '24h')).toBe('00:05');
    expect(formatTimeDisplay('14:00', '24h')).toBe('14:00');
    expect(formatTimeDisplay(null, '12h')).toBe('--:--');

    expect(formatPhaseRange('TARDE', '12h')).toBe('12:00 pm – 7:00 pm');
    expect(formatPhaseRange('TARDE', '24h')).toBe('12:00 – 19:00');
  });

  it('blocks ENFOQUE/RUTINA collisions on the same hour while allowing RECORDATORIO with advisory notice', () => {
    const focusOnFocus = detectScheduleConflict('14:00', 'ENFOQUE', occupied);
    expect(focusOnFocus?.severity).toBe('blocking');
    expect(focusOnFocus?.blockingItems[0].itemId).toBe('focus-1');

    const routineOnFocus = detectScheduleConflict('14:00', 'RUTINA', occupied);
    expect(routineOnFocus?.severity).toBe('blocking');

    const reminderOnFocus = detectScheduleConflict('14:00', 'RECORDATORIO', occupied);
    expect(reminderOnFocus?.severity).toBe('advisory');
    expect(reminderOnFocus?.blockingItems.length).toBe(0);

    const focusOnReminder = detectScheduleConflict('16:00', 'ENFOQUE', occupied);
    expect(focusOnReminder?.severity).toBe('advisory');

    const selfReschedule = detectScheduleConflict('14:00', 'ENFOQUE', occupied, {
      tipo: 'ENFOQUE',
      itemId: 'focus-1',
    });
    expect(selfReschedule).toBeNull();
  });

  it('suggests the next free slot in the phase when preferred hour is already taken', () => {
    expect(findNextAvailableTimeInPhase('TARDE', occupied, 'ENFOQUE', '14:00')).toBe('15:00');
    expect(findNextAvailableTimeInPhase('MANANA', occupied, 'RUTINA', '08:00')).toBe('08:00');
  });
});
