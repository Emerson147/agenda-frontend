import { TestBed } from '@angular/core/testing';
import { of } from 'rxjs';
import { HistorialDia, RutinaDiaria } from '../../../core/models/agenda.model';
import { TareaEnfoque } from '../../../core/models/tarea-enfoque.model';
import { AgendaGatewayPort } from '../../../core/ports/agenda.gateway';
import { FocusGatewayPort } from '../../../core/ports/focus.gateway';
import {
  AgendaService,
  formatLocalIsoDate,
  shiftIsoDate,
} from '../../../core/services/agenda.service';
import { TareaEnfoqueService } from '../../../core/services/tarea-enfoque.service';
import { DashboardStateService } from './dashboard-state.service';

describe('DashboardStateService (Real Historial & Habit Tracker)', () => {
  let service: DashboardStateService;
  let agendaService: AgendaService;
  let tareaService: TareaEnfoqueService;
  let agendaGatewaySpy: jasmine.SpyObj<AgendaGatewayPort>;
  let focusGatewaySpy: jasmine.SpyObj<FocusGatewayPort>;

  const today = formatLocalIsoDate(new Date());
  const yesterday = shiftIsoDate(today, -1);
  const twoDaysAgo = shiftIsoDate(today, -2);

  const sampleHistory: HistorialDia[] = [
    {
      fecha: twoDaysAgo,
      diaCerrado: true,
      itemsCompletados: 3,
      itemsTotales: 3,
      reflexiones: [{ pregunta: '¿Qué logré hoy?', respuesta: 'Terminé enfoque y calistenia' }],
    },
    {
      fecha: yesterday,
      diaCerrado: true,
      itemsCompletados: 2,
      itemsTotales: 3,
      reflexiones: [{ pregunta: '¿Qué logré hoy?', respuesta: 'Dormí temprano' }],
    },
  ];

  const sampleRoutines: RutinaDiaria[] = [
    { id: 'rut-1', titulo: 'Despertar a las 6:00', seriesTotales: 1, seriesCompletadasHoy: 1 },
    { id: 'rut-2', titulo: 'Planchas', seriesTotales: 2, seriesCompletadasHoy: 0 },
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

  beforeEach(() => {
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
    agendaGatewaySpy.getAgendaDia.and.returnValue(
      of({ fecha: today, diaCerrado: false, items: [], reflexiones: [] })
    );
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

    TestBed.configureTestingModule({
      providers: [
        { provide: AgendaGatewayPort, useValue: agendaGatewaySpy },
        { provide: FocusGatewayPort, useValue: focusGatewaySpy },
      ],
    });

    agendaService = TestBed.inject(AgendaService);
    tareaService = TestBed.inject(TareaEnfoqueService);
    service = TestBed.inject(DashboardStateService);
  });

  it('computes real streak, closed days, journal entries, and harmony score from historial + habits', () => {
    agendaService.loadAll(today).subscribe();
    tareaService.cargarTareas().subscribe();
    service.loadRange(7).subscribe();

    expect(service.trackerDays().length).toBe(7);
    expect(service.closedDaysCount()).toBe(2);
    // Two closed prior days + today has 1 completed habit => 3-day consecutive streak
    expect(service.currentStreakDays()).toBe(3);
    expect(service.habitsTodaySummary()).toEqual({ completed: 1, total: 2, percent: 50 });
    expect(service.focusSummary().completedCycles).toBe(1);
    expect(service.focusSummary().estimatedCycles).toBe(2);

    // Journal entries are sorted newest first
    expect(service.journalEntries().map((e) => e.fecha)).toEqual([yesterday, twoDaysAgo]);
    expect(service.harmonySnapshot().pillars.length).toBe(3);
  });

  it('queries GET /historial with exact desde/hasta window when switching 7 / 14 / 30 days', () => {
    service.loadRange(30).subscribe();
    expect(agendaGatewaySpy.getHistorial).toHaveBeenCalledWith(shiftIsoDate(today, -29), today);
    expect(service.trackerDays().length).toBe(30);
    expect(service.harmonySnapshot().caption).toContain('30 días');
  });
});
