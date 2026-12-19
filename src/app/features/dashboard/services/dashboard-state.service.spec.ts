import { TestBed } from '@angular/core/testing';
import { of } from 'rxjs';
import {
  AgendaDia,
  DiaSemana,
  HistorialDia,
  RutinaDiaria,
  TODOS_LOS_DIAS,
  getDiaSemanaFromIsoDate,
} from '../../../core/models/agenda.model';
import { Idea } from '../../../core/models/idea.model';
import { TareaEnfoque } from '../../../core/models/tarea-enfoque.model';
import { AgendaGatewayPort } from '../../../core/ports/agenda.gateway';
import { FocusGatewayPort } from '../../../core/ports/focus.gateway';
import { IdeaGatewayPort } from '../../../core/ports/idea.gateway';
import {
  AgendaService,
  formatLocalIsoDate,
  shiftIsoDate,
} from '../../../core/services/agenda.service';
import { IdeaInboxService } from '../../../core/services/idea-inbox.service';
import { LayoutService } from '../../../core/services/layout.service';
import { TareaEnfoqueService } from '../../../core/services/tarea-enfoque.service';
import { DashboardStateService } from './dashboard-state.service';

describe('DashboardStateService (Zen 2.0 Cross-Module Analytics)', () => {
  let service: DashboardStateService;
  let agendaService: AgendaService;
  let tareaService: TareaEnfoqueService;
  let ideaInboxService: IdeaInboxService;
  let layoutService: LayoutService;
  let agendaGatewaySpy: jasmine.SpyObj<AgendaGatewayPort>;
  let focusGatewaySpy: jasmine.SpyObj<FocusGatewayPort>;
  let ideaGatewaySpy: jasmine.SpyObj<IdeaGatewayPort>;

  const today = formatLocalIsoDate(new Date());
  const yesterday = shiftIsoDate(today, -1);
  const twoDaysAgo = shiftIsoDate(today, -2);
  const todayWeekday: DiaSemana = getDiaSemanaFromIsoDate(today);
  const otherWeekday: DiaSemana = TODOS_LOS_DIAS.find((d) => d !== todayWeekday) ?? 'DOM';

  const sampleTodayAgenda: AgendaDia = {
    fecha: today,
    diaCerrado: false,
    items: [
      {
        itemId: 'rut-1',
        tipo: 'RUTINA',
        titulo: 'Despertar a las 6:00',
        faseDia: 'MANANA',
        horaProgramada: '06:00',
        completado: true,
      },
      {
        itemId: 'task-1',
        tipo: 'ENFOQUE',
        titulo: 'Construir Tracker real',
        faseDia: 'NOCHE',
        horaProgramada: '23:55',
        completado: false,
      },
    ],
    reflexiones: [],
  };

  const sampleHistory: HistorialDia[] = [
    {
      fecha: twoDaysAgo,
      diaCerrado: true,
      itemsCompletados: 3,
      itemsTotales: 3,
      reflexiones: [{ pregunta: '¿Qué logré hoy?', respuesta: 'Terminé enfoque y calistenia' }],
      items: [
        { itemId: 'm1', tipo: 'RUTINA', titulo: 'Agua', faseDia: 'MANANA', completado: true },
        { itemId: 'm2', tipo: 'ENFOQUE', titulo: 'API', faseDia: 'MANANA', completado: true },
        { itemId: 't1', tipo: 'ENFOQUE', titulo: 'UI', faseDia: 'TARDE', completado: true },
      ],
    },
    {
      fecha: yesterday,
      diaCerrado: true,
      itemsCompletados: 2,
      itemsTotales: 4,
      reflexiones: [{ pregunta: '¿Qué logré hoy?', respuesta: 'Dormí temprano' }],
      items: [
        { itemId: 'm3', tipo: 'RUTINA', titulo: 'Leer', faseDia: 'MANANA', completado: true },
        { itemId: 't2', tipo: 'ENFOQUE', titulo: 'Tests', faseDia: 'TARDE', completado: true },
        { itemId: 't3', tipo: 'ENFOQUE', titulo: 'Docs', faseDia: 'TARDE', completado: false },
        { itemId: 'n1', tipo: 'RECORDATORIO', titulo: 'Luz', faseDia: 'NOCHE', completado: false },
      ],
    },
  ];

  const sampleRoutines: RutinaDiaria[] = [
    {
      id: 'rut-1',
      titulo: 'Despertar a las 6:00',
      seriesTotales: 1,
      seriesCompletadasHoy: 1,
      diasSemana: [todayWeekday],
    },
    {
      id: 'rut-2',
      titulo: 'Planchas',
      seriesTotales: 2,
      seriesCompletadasHoy: 1,
    },
    {
      id: 'rut-off-day',
      titulo: 'Rutina de otro día',
      seriesTotales: 1,
      seriesCompletadasHoy: 0,
      diasSemana: [otherWeekday],
    },
  ];

  const sampleTasks: TareaEnfoque[] = [
    {
      id: 'task-1',
      titulo: 'Construir Tracker real',
      pomodorosEstimados: 2,
      pomodorosCompletados: 1,
      completada: false,
    },
  ];

  const sampleIdeas: Idea[] = [
    {
      id: 'idea-1',
      contenido: 'Revisar atajos de teclado del dashboard',
      procesada: false,
    },
  ];

  beforeEach(() => {
    window.localStorage.removeItem('santuario:layout-prefs');

    agendaGatewaySpy = jasmine.createSpyObj<AgendaGatewayPort>('AgendaGatewayPort', [
      'listRecordatorios',
      'createRecordatorio',
      'updateRecordatorio',
      'completeRecordatorio',
      'listRutinas',
      'createRutina',
      'updateRutina',
      'markRutinaSeries',
      'deleteRutina',
      'getAgendaDia',
      'planificarItem',
      'desplanificarItem',
      'getPreguntasCierre',
      'cerrarDia',
      'getHistorial',
    ]);
    agendaGatewaySpy.getAgendaDia.and.returnValue(of(sampleTodayAgenda));
    agendaGatewaySpy.listRecordatorios.and.returnValue(of([]));
    agendaGatewaySpy.listRutinas.and.returnValue(of(sampleRoutines));
    agendaGatewaySpy.getHistorial.and.returnValue(of(sampleHistory));

    focusGatewaySpy = jasmine.createSpyObj<FocusGatewayPort>('FocusGatewayPort', [
      'loadCachedTask',
      'saveCachedTask',
      'listTasks',
      'createTask',
      'updateTask',
      'deleteTask',
      'getActiveCycle',
      'startCycle',
      'completeCycle',
      'interruptCycle',
      'completeTask',
    ]);
    focusGatewaySpy.loadCachedTask.and.returnValue(null);
    focusGatewaySpy.listTasks.and.returnValue(of(sampleTasks));

    ideaGatewaySpy = jasmine.createSpyObj<IdeaGatewayPort>('IdeaGatewayPort', [
      'listPending',
      'create',
      'convert',
      'markProcessed',
      'delete',
    ]);
    ideaGatewaySpy.listPending.and.returnValue(of(sampleIdeas));

    TestBed.configureTestingModule({
      providers: [
        { provide: AgendaGatewayPort, useValue: agendaGatewaySpy },
        { provide: FocusGatewayPort, useValue: focusGatewaySpy },
        { provide: IdeaGatewayPort, useValue: ideaGatewaySpy },
      ],
    });

    agendaService = TestBed.inject(AgendaService);
    tareaService = TestBed.inject(TareaEnfoqueService);
    ideaInboxService = TestBed.inject(IdeaInboxService);
    layoutService = TestBed.inject(LayoutService);
    service = TestBed.inject(DashboardStateService);
  });

  it('computes weekday-filtered habit progress, streaks, phase energy peaks, week dots, and journal', () => {
    agendaService.loadAll(today).subscribe();
    tareaService.cargarTareas().subscribe();
    ideaInboxService.loadPending().subscribe();
    service.loadRange(7).subscribe();
    service.loadCurrentWeek().subscribe();

    expect(service.trackerDays().length).toBe(7);
    expect(service.closedDaysCount()).toBe(2);
    expect(service.currentStreakDays()).toBe(3);
    expect(service.bestStreakDays()).toBe(3);

    // Off-day routine excluded; pending habits appear before completed ones
    expect(service.todayRoutines().map((r) => r.id)).toEqual(['rut-1', 'rut-2']);
    expect(service.habitsTodaySummary()).toEqual({ completed: 1, total: 2, percent: 50 });
    expect(service.habitProgressItems().map((h) => h.id)).toEqual(['rut-2', 'rut-1']);
    expect(service.habitProgressItems()[0].percent).toBe(50);

    // Phase performance detects MANANA (4/4 = 100%) as peak energy window
    const phases = service.phasePerformance();
    const morning = phases.find((p) => p.phase === 'MANANA');
    const afternoon = phases.find((p) => p.phase === 'TARDE');
    expect(morning?.completed).toBe(4);
    expect(morning?.percent).toBe(100);
    expect(morning?.isPeak).toBeTrue();
    expect(afternoon?.completed).toBe(2);
    expect(afternoon?.total).toBe(3);

    expect(service.weekPulse().days.length).toBe(7);
    expect(service.pendingIdeasCount()).toBe(1);
    expect(service.journalEntries().map((e) => e.fecha)).toEqual([yesterday, twoDaysAgo]);
  });

  it('builds nowSnapshot from next upcoming Agenda block respecting 12h/24h time format', () => {
    layoutService.setTimeFormat('24h');
    agendaService.loadAll(today).subscribe();
    tareaService.cargarTareas().subscribe();

    const snap24 = service.nowSnapshot();
    expect(snap24.mode).toBe('upcoming');
    expect(snap24.title).toBe('Construir Tracker real');
    expect(snap24.subtitle).toContain('23:55');
    expect(snap24.actionRoute).toBe('/sanctuary');
    expect(snap24.focusTaskId).toBe('task-1');

    layoutService.setTimeFormat('12h');
    const snap12 = service.nowSnapshot();
    expect(snap12.subtitle.toLowerCase()).toContain('11:55 pm');
  });

  it('marks all tied phases as peak when two time windows share the highest completion rate and count', () => {
    agendaGatewaySpy.getHistorial.and.returnValue(
      of([
        {
          fecha: yesterday,
          diaCerrado: true,
          itemsCompletados: 4,
          itemsTotales: 6,
          reflexiones: [],
          items: [
            { itemId: 't1', tipo: 'ENFOQUE', titulo: 'Tarde 1', faseDia: 'TARDE', completado: true },
            { itemId: 't2', tipo: 'ENFOQUE', titulo: 'Tarde 2', faseDia: 'TARDE', completado: true },
            { itemId: 't3', tipo: 'ENFOQUE', titulo: 'Tarde 3', faseDia: 'TARDE', completado: false },
            { itemId: 'n1', tipo: 'ENFOQUE', titulo: 'Noche 1', faseDia: 'NOCHE', completado: true },
            { itemId: 'n2', tipo: 'ENFOQUE', titulo: 'Noche 2', faseDia: 'NOCHE', completado: true },
            { itemId: 'n3', tipo: 'ENFOQUE', titulo: 'Noche 3', faseDia: 'NOCHE', completado: false },
          ],
        },
      ])
    );

    service.loadRange(7).subscribe();
    const peaks = service.phasePerformance().filter((p) => p.isPeak).map((p) => p.phase);
    expect(peaks).toEqual(['TARDE', 'NOCHE']);
  });

  it('surfaces a paused Sanctuary task in nowSnapshot when today has no scheduled blocks', () => {
    agendaGatewaySpy.getAgendaDia.and.returnValue(
      of({ fecha: today, diaCerrado: false, items: [], reflexiones: [] })
    );
    agendaService.loadAll(today).subscribe();
    tareaService.cargarTareas().subscribe();

    const snap = service.nowSnapshot();
    expect(snap.mode).toBe('upcoming');
    expect(snap.eyebrow).toBe('Foco listo en Santuario');
    expect(snap.title).toBe('Construir Tracker real');
    expect(snap.actionRoute).toBe('/sanctuary');
  });

  it('queries GET /historial with exact desde/hasta window when switching 7 / 14 / 30 days', () => {
    service.loadRange(30).subscribe();
    expect(agendaGatewaySpy.getHistorial).toHaveBeenCalledWith(shiftIsoDate(today, -29), today);
    expect(service.trackerDays().length).toBe(30);
  });

  it('computes real focus minutes, clean-cycle ratio, and peak phase from backend ciclos[]', () => {
    focusGatewaySpy.listTasks.and.returnValue(
      of([
        {
          id: 't-ciclos',
          titulo: 'Arquitectura',
          pomodorosEstimados: 4,
          pomodorosCompletados: 2,
          completada: false,
          ciclos: [
            {
              id: 'c1',
              horaInicio: '2026-12-18T08:30:00',
              horaFin: '2026-12-18T09:15:00',
              estado: 'COMPLETADO',
              duracionMinutos: 45,
              tipo: 'ENFOQUE',
            },
            {
              id: 'c2',
              horaInicio: '2026-12-18T10:00:00',
              horaFin: '2026-12-18T10:50:00',
              estado: 'COMPLETADO',
              duracionMinutos: 50,
              tipo: 'ENFOQUE',
            },
            {
              id: 'c3',
              horaInicio: '2026-12-18T15:00:00',
              horaFin: '2026-12-18T15:10:00',
              estado: 'INTERRUMPIDO',
              duracionMinutos: 25,
              tipo: 'ENFOQUE',
            },
            {
              id: 'c4',
              horaInicio: '2026-12-18T10:50:00',
              horaFin: '2026-12-18T11:00:00',
              estado: 'COMPLETADO',
              duracionMinutos: 10,
              tipo: 'RECESO',
            },
          ],
        },
      ])
    );

    tareaService.cargarTareas().subscribe();
    const summary = service.focusSummary();

    expect(summary.totalFocusMinutes).toBe(95);
    expect(summary.interruptedCycles).toBe(1);
    expect(summary.focusQualityPercent).toBe(67);
    expect(summary.peakFocusPhaseLabel).toBe('Mañana');
  });
});
