import { CicloPeriodo, DashboardTask, PeriodBaseline, SolarRitual } from '../models/dashboard.model';

export const DEFAULT_DASHBOARD_TASKS: readonly DashboardTask[] = [
  {
    id: 'task-1',
    title: 'Diseñar flujo de enfoque y vista semanal',
    pomodoros: 3,
    pomodorosCompleted: 2,
    completed: false,
  },
  {
    id: 'task-2',
    title: 'Revisar notas de arquitectura y tokens OKLCH',
    pomodoros: 2,
    pomodorosCompleted: 2,
    completed: true,
  },
  {
    id: 'task-3',
    title: 'Preparar bloques de lectura profunda sin distracciones',
    pomodoros: 2,
    pomodorosCompleted: 0,
    completed: false,
  },
];

export const DEFAULT_SOLAR_RITUALS: readonly SolarRitual[] = [
  {
    id: 'alba',
    label: 'Alba',
    window: '06:00 - 09:00',
    habitSummary: 'Inicio sereno, hidratación y primera intención',
    icon: 'wb_twilight',
    priorDays: [true, true, true, true, true, true],
    completedToday: true,
  },
  {
    id: 'meridiano',
    label: 'Meridiano',
    window: '12:00 - 15:00',
    habitSummary: 'Pausa sin pantallas, estiramiento y té',
    icon: 'wb_sunny',
    priorDays: [true, true, false, true, true, false],
    completedToday: true,
  },
  {
    id: 'ocaso',
    label: 'Ocaso',
    window: '19:30 - 21:30',
    habitSummary: 'Cierre de pendientes, lectura breve y reposo óptico',
    icon: 'nights_stay',
    priorDays: [true, true, true, true, false, true],
    completedToday: false,
  },
];

export const DASHBOARD_PERIOD_BASELINES: Record<CicloPeriodo, PeriodBaseline> = {
  semana: {
    caption: 'Equilibrio semanal entre inmersión profunda y pausas conscientes.',
    baseDeepFocus: 84,
    baseBreaks: 78,
    baseNightClose: 86,
    protectedHours: 14,
    calmStreakDays: 12,
    breakDetail: '14 pausas · 3h 15m',
    nightDetail: '6/7 noches antes de 21:30',
    studySeries: [
      { id: 'lun', label: 'Lun', fullLabel: 'Lunes', minutes: 150, blocks: 6 },
      { id: 'mar', label: 'Mar', fullLabel: 'Martes', minutes: 125, blocks: 5 },
      { id: 'mie', label: 'Mié', fullLabel: 'Miércoles', minutes: 175, blocks: 7 },
      { id: 'jue', label: 'Jue', fullLabel: 'Jueves', minutes: 100, blocks: 4 },
      { id: 'vie', label: 'Vie', fullLabel: 'Viernes', minutes: 150, blocks: 6 },
      { id: 'sab', label: 'Sáb', fullLabel: 'Sábado', minutes: 75, blocks: 3 },
      { id: 'hoy', label: 'Hoy', fullLabel: 'Hoy', minutes: 0, blocks: 0, isCurrent: true },
    ],
  },
  lunar: {
    caption: 'Cadencia consolidada en los últimos 28 días de práctica.',
    baseDeepFocus: 81,
    baseBreaks: 82,
    baseNightClose: 79,
    protectedHours: 54,
    calmStreakDays: 19,
    breakDetail: '52 pausas · 12h 20m',
    nightDetail: '22/28 noches serenas',
    studySeries: [
      { id: 's1', label: 'Sem 1', fullLabel: 'Semana 1', minutes: 650, blocks: 26 },
      { id: 's2', label: 'Sem 2', fullLabel: 'Semana 2', minutes: 725, blocks: 29 },
      { id: 's3', label: 'Sem 3', fullLabel: 'Semana 3', minutes: 600, blocks: 24 },
      { id: 's4', label: 'Actual', fullLabel: 'Semana actual', minutes: 775, blocks: 31, isCurrent: true },
    ],
  },
  estacion: {
    caption: 'Tendencia trimestral de atención sostenida sin fatiga.',
    baseDeepFocus: 86,
    baseBreaks: 80,
    baseNightClose: 83,
    protectedHours: 162,
    calmStreakDays: 31,
    breakDetail: '148 pausas · 36h',
    nightDetail: '74/90 noches serenas',
    studySeries: [
      { id: 'm1', label: 'Mes 1', fullLabel: 'Primer mes', minutes: 2450, blocks: 98 },
      { id: 'm2', label: 'Mes 2', fullLabel: 'Segundo mes', minutes: 2725, blocks: 109 },
      { id: 'm3', label: 'Actual', fullLabel: 'Mes actual', minutes: 2600, blocks: 104, isCurrent: true },
    ],
  },
  anual: {
    caption: 'Panorama anual de constancia y descanso protegido.',
    baseDeepFocus: 88,
    baseBreaks: 85,
    baseNightClose: 84,
    protectedHours: 640,
    calmStreakDays: 45,
    breakDetail: '580 pausas · 145h',
    nightDetail: '306/365 noches serenas',
    studySeries: [
      { id: 'q1', label: 'T1', fullLabel: 'Trimestre 1', minutes: 6900, blocks: 276 },
      { id: 'q2', label: 'T2', fullLabel: 'Trimestre 2', minutes: 7450, blocks: 298 },
      { id: 'q3', label: 'T3', fullLabel: 'Trimestre 3', minutes: 7100, blocks: 284 },
      { id: 'q4', label: 'T4', fullLabel: 'Trimestre actual', minutes: 7775, blocks: 311, isCurrent: true },
    ],
  },
};
