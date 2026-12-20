import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { of } from 'rxjs';
import { StageOverlayService } from '../../../../core/dialog/stage-overlay.service';
import {
  AgendaDia,
  HistorialDia,
  Recordatorio,
  RutinaDiaria,
} from '../../../../core/models/agenda.model';
import { TareaEnfoque } from '../../../../core/models/tarea-enfoque.model';
import { AgendaGatewayPort } from '../../../../core/ports/agenda.gateway';
import { FocusGatewayPort } from '../../../../core/ports/focus.gateway';
import { formatLocalIsoDate } from '../../../../core/services/agenda.service';
import {
  buildWeekDates,
  getIsoWeekNumber,
  getMondayIsoDate,
} from '../../services/calendar-week-state.service';
import { CalendarPage } from './calendar.page';

describe('CalendarPage', () => {
  let fixture: ComponentFixture<CalendarPage>;
  let component: CalendarPage;
  let router: Router;
  let stageOverlay: StageOverlayService;
  let agendaGatewaySpy: jasmine.SpyObj<AgendaGatewayPort>;
  let focusGatewaySpy: jasmine.SpyObj<FocusGatewayPort>;

  const todayIso = formatLocalIsoDate(new Date());
  const mondayIso = getMondayIsoDate(todayIso);
  const wednesdayIso = buildWeekDates(mondayIso)[2];

  const sampleTask: TareaEnfoque = {
    id: 'task-1',
    titulo: 'Código puro sin IA',
    pomodorosEstimados: 3,
    pomodorosCompletados: 0,
    completada: false,
  };

  const sampleRoutine: RutinaDiaria = {
    id: 'rut-1',
    titulo: 'Calistenia',
    seriesTotales: 3,
    seriesCompletadasHoy: 0,
    diasSemana: ['LUN', 'MIE', 'VIE'],
  };

  const sampleReminder: Recordatorio = {
    id: 'rec-1',
    titulo: 'Pagar internet',
    completado: false,
  };

  const sampleWeekHistory: HistorialDia[] = [
    {
      fecha: mondayIso,
      diaCerrado: false,
      itemsCompletados: 0,
      itemsTotales: 1,
      reflexiones: [],
      items: [
        {
          itemId: 'task-1',
          tipo: 'ENFOQUE',
          titulo: 'Código puro sin IA',
          faseDia: 'TARDE',
          horaProgramada: '15:15',
          completado: false,
          pomodorosCompletados: 0,
          pomodorosEstimados: 3,
        },
      ],
    },
  ];

  const emptyAgenda: AgendaDia = {
    fecha: todayIso,
    diaCerrado: false,
    items: [],
    reflexiones: [],
  };

  beforeEach(() => {
    localStorage.removeItem('santuario:layout-prefs');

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
    agendaGatewaySpy.getHistorial.and.returnValue(of(sampleWeekHistory));
    agendaGatewaySpy.getAgendaDia.and.returnValue(of(emptyAgenda));
    agendaGatewaySpy.listRecordatorios.and.returnValue(of([sampleReminder]));
    agendaGatewaySpy.listRutinas.and.returnValue(of([sampleRoutine]));
    agendaGatewaySpy.planificarItem.and.returnValue(of(void 0));
    agendaGatewaySpy.desplanificarItem.and.returnValue(of(void 0));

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
    focusGatewaySpy.listTasks.and.returnValue(of([sampleTask]));
    focusGatewaySpy.createTask.and.returnValue(
      of({
        id: 'task-wed',
        titulo: 'Inglés 40m',
        pomodorosEstimados: 2,
        pomodorosCompletados: 0,
        completada: false,
      })
    );

    TestBed.configureTestingModule({
      imports: [CalendarPage],
      providers: [
        provideRouter([]),
        { provide: AgendaGatewayPort, useValue: agendaGatewaySpy },
        { provide: FocusGatewayPort, useValue: focusGatewaySpy },
      ],
    });

    router = TestBed.inject(Router);
    spyOn(router, 'navigate').and.returnValue(Promise.resolve(true));

    stageOverlay = TestBed.inject(StageOverlayService);
    spyOn(stageOverlay, 'runViewTransition').and.callFake((update, cleanup) => {
      update();
      cleanup?.();
    });
    spyOn(stageOverlay, 'runPeerSlide').and.callFake((_dir, update) => {
      update();
    });

    fixture = TestBed.createComponent(CalendarPage);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  afterEach(() => {
    localStorage.removeItem('santuario:layout-prefs');
  });

  it('computes Monday start, 7-day range, and ISO week number cleanly', () => {
    // 2026-12-20 is Sunday -> Monday is 2026-12-14 (ISO week 51)
    expect(getMondayIsoDate('2026-12-20')).toBe('2026-12-14');
    expect(buildWeekDates('2026-12-14')).toEqual([
      '2026-12-14',
      '2026-12-15',
      '2026-12-16',
      '2026-12-17',
      '2026-12-18',
      '2026-12-19',
      '2026-12-20',
    ]);
    expect(getIsoWeekNumber('2026-12-14')).toBe(51);
  });

  it('renders 7-day Hobonichi Weeks grid, Intentions tray, Ritmo semanal card, and no redundant FAB', () => {
    const el = fixture.nativeElement as HTMLElement;
    expect(component.calendarState.weekDays().length).toBe(7);
    expect(el.textContent).toContain('Código puro sin IA');
    expect(el.textContent).toContain('Bandeja de intenciones');
    expect(el.textContent).toContain('Ritmo semanal');
    expect(el.textContent).toContain('Recordatorios');
    expect(el.textContent).toContain('Franja libre');
    expect(el.textContent).toContain('de enfoque planificado');
    expect(component.calendarState.weekDays()[0].focusMinutes).toBe(
      3 * component.layoutService.focusMinutes()
    );
    expect(component.calendarState.weekSummary().totalFocusMinutes).toBe(
      3 * component.layoutService.focusMinutes()
    );
    expect(el.querySelector('m3-fab')).toBeNull();
  });

  it('orchestrates Container Transform for desktop CTA and creates+schedules on a chosen weekday', () => {
    component.onSelectDay(wednesdayIso);
    component.openDesktopAddDialog();

    expect(stageOverlay.runViewTransition).toHaveBeenCalledWith(
      jasmine.any(Function),
      undefined,
      { rootClass: 'vt-dialog-open' }
    );
    expect(component.isPlanDialogOpen()).toBeTrue();
    expect(component.planDialogVtName()).toBe('dialog-transform');
    expect(component.desktopAddInvisible()).toBeTrue();

    component.onPlanSubmitted({
      mode: 'new',
      tipo: 'ENFOQUE',
      titulo: 'Inglés 40m',
      itemId: '',
      pomodorosEstimados: 2,
      seriesTotales: 1,
      diasSemana: ['LUN', 'MAR', 'MIE', 'JUE', 'VIE', 'SAB', 'DOM'],
      scheduleInTimeline: true,
      faseDia: 'TARDE',
      horaProgramada: '14:30',
    });

    expect(focusGatewaySpy.createTask).toHaveBeenCalledWith({
      practicanteId: 'me',
      titulo: 'Inglés 40m',
      pomodorosEstimados: 2,
    });
    expect(agendaGatewaySpy.planificarItem).toHaveBeenCalledWith('ENFOQUE', {
      itemId: 'task-wed',
      fecha: wednesdayIso,
      faseDia: 'TARDE',
      horaProgramada: '14:30',
    });
    expect(component.isPlanDialogOpen()).toBeFalse();
    expect(component.activeVtSource()).toBeNull();
  });

  it('opens a specific calendar date in /agenda and focuses an ENFOQUE block in /sanctuary', () => {
    component.onOpenInAgenda(wednesdayIso);
    expect(component.agendaService.selectedDate()).toBe(wednesdayIso);
    expect(router.navigate).toHaveBeenCalledWith(['/agenda']);

    component.onFocusBlock(sampleWeekHistory[0].items![0]);
    expect(component.tareaService.tareaActiva()?.id).toBe('task-1');
    expect(router.navigate).toHaveBeenCalledWith(['/sanctuary']);
  });

  it('groups blocks by Morning/Afternoon/Night lanes and moves a block across days safely', () => {
    const monday = component.calendarState.weekDays()[0];
    expect(monday.itemsByPhase.TARDE.length).toBe(1);
    expect(monday.itemsByPhase.MANANA.length).toBe(0);

    const el = fixture.nativeElement as HTMLElement;
    expect(el.textContent).toContain('Mañana');
    expect(el.textContent).toContain('Tarde');
    expect(el.textContent).toContain('Noche');

    const item = monday.itemsByPhase.TARDE[0];
    component.onMoveBlock({
      sourceFecha: mondayIso,
      targetFecha: wednesdayIso,
      targetFase: 'NOCHE',
      item,
      mode: 'move',
    });

    expect(agendaGatewaySpy.planificarItem).toHaveBeenCalledWith('ENFOQUE', {
      itemId: 'task-1',
      fecha: wednesdayIso,
      faseDia: 'NOCHE',
      horaProgramada: '20:00',
    });
    expect(agendaGatewaySpy.desplanificarItem).toHaveBeenCalledWith(
      mondayIso,
      'ENFOQUE',
      'task-1'
    );
  });

  it('replicates selected day blocks to open weekdays while skipping closed days and invalid routine weekdays', () => {
    const tuesdayIso = buildWeekDates(mondayIso)[1];
    const thursdayIso = buildWeekDates(mondayIso)[3];
    const fridayIso = buildWeekDates(mondayIso)[4];

    agendaGatewaySpy.getHistorial.and.returnValue(
      of([
        {
          fecha: mondayIso,
          diaCerrado: false,
          itemsCompletados: 1,
          itemsTotales: 3,
          reflexiones: [],
          items: [
            {
              itemId: 'task-1',
              tipo: 'ENFOQUE',
              titulo: 'Código puro sin IA',
              faseDia: 'TARDE',
              horaProgramada: '15:15',
              completado: false,
            },
            {
              itemId: 'rut-1', // applies only LUN, MIE, VIE
              tipo: 'RUTINA',
              titulo: 'Calistenia',
              faseDia: 'TARDE',
              horaProgramada: '16:45',
              completado: true,
            },
            {
              itemId: 'rec-done',
              tipo: 'RECORDATORIO',
              titulo: 'Pagar recibo',
              faseDia: 'MANANA',
              horaProgramada: '09:00',
              completado: true,
            },
          ],
        },
        {
          fecha: thursdayIso,
          diaCerrado: true,
          itemsCompletados: 0,
          itemsTotales: 0,
          reflexiones: [],
          items: [],
        },
      ])
    );

    component.calendarState.loadWeek(mondayIso).subscribe();
    component.onSelectDay(mondayIso);
    agendaGatewaySpy.planificarItem.calls.reset();

    component.onReplicateSelectedDay();

    const plannedCalls = agendaGatewaySpy.planificarItem.calls.allArgs();
    // ENFOQUE cloned to open weekdays (Tue, Wed, Fri) — Thu skipped (closed)
    expect(
      plannedCalls.filter(([tipo, req]) => tipo === 'ENFOQUE' && req.itemId === 'task-1').map(([, req]) => req.fecha)
    ).toEqual([tuesdayIso, wednesdayIso, fridayIso]);

    // RUTINA (LUN/MIE/VIE) cloned ONLY to Wed & Fri (Tue skipped by diasSemana, Thu closed)
    expect(
      plannedCalls.filter(([tipo, req]) => tipo === 'RUTINA' && req.itemId === 'rut-1').map(([, req]) => req.fecha)
    ).toEqual([wednesdayIso, fridayIso]);

    // Completed one-off reminder is never cloned
    expect(plannedCalls.some(([tipo]) => tipo === 'RECORDATORIO')).toBeFalse();
  });

  it('reflects global 12h/24h time format in Calendar and auto-shifts moved exclusive blocks off occupied hours', () => {
    component.layoutService.setTimeFormat('12h');
    fixture.detectChanges();
    expect((fixture.nativeElement as HTMLElement).textContent).toContain('3:15 pm');

    component.layoutService.setTimeFormat('24h');
    fixture.detectChanges();
    expect((fixture.nativeElement as HTMLElement).textContent).toContain('15:15');

    // Wednesday already has an ENFOQUE at 15:15; moving Monday's ENFOQUE (15:15) should auto-shift to next free TARDE slot (14:00)
    agendaGatewaySpy.getHistorial.and.returnValue(
      of([
        ...sampleWeekHistory,
        {
          fecha: wednesdayIso,
          diaCerrado: false,
          itemsCompletados: 0,
          itemsTotales: 1,
          reflexiones: [],
          items: [
            {
              itemId: 'other-focus',
              tipo: 'ENFOQUE',
              titulo: 'Otro bloque',
              faseDia: 'TARDE',
              horaProgramada: '15:15',
            },
          ],
        },
      ])
    );

    component.calendarState.loadWeek(mondayIso).subscribe();
    agendaGatewaySpy.planificarItem.calls.reset();

    component.onMoveBlock({
      sourceFecha: mondayIso,
      targetFecha: wednesdayIso,
      targetFase: 'TARDE',
      item: sampleWeekHistory[0].items![0],
      mode: 'move',
    });

    expect(agendaGatewaySpy.planificarItem).toHaveBeenCalledWith('ENFOQUE', {
      itemId: 'task-1',
      fecha: wednesdayIso,
      faseDia: 'TARDE',
      horaProgramada: '14:00',
    });
  });

  it('supports Alt-duplicate without removing source block and click-to-edit exact hour with accessible triggers', () => {
    const item = sampleWeekHistory[0].items![0];
    agendaGatewaySpy.planificarItem.calls.reset();
    agendaGatewaySpy.desplanificarItem.calls.reset();

    // Duplicate mode keeps source block intact
    component.onMoveBlock({
      sourceFecha: mondayIso,
      targetFecha: wednesdayIso,
      targetFase: 'TARDE',
      item,
      mode: 'duplicate',
    });

    expect(agendaGatewaySpy.planificarItem).toHaveBeenCalledWith('ENFOQUE', {
      itemId: 'task-1',
      fecha: wednesdayIso,
      faseDia: 'TARDE',
      horaProgramada: '15:15',
    });
    expect(agendaGatewaySpy.desplanificarItem).not.toHaveBeenCalled();

    // Accessible click/Enter on a block opens Reprogramar dialog preserving exact hour
    const editBtn = (fixture.nativeElement as HTMLElement).querySelector(
      'button[aria-label^="Reprogramar Código puro sin IA"]'
    ) as HTMLButtonElement | null;
    expect(editBtn).toBeTruthy();

    component.onEditBlock({ fecha: mondayIso, item });
    expect(component.isPlanDialogOpen()).toBeTrue();
    expect(component.planPreset()?.headline).toBe('Reprogramar bloque');
    expect(component.planPreset()?.horaProgramada).toBe('15:15');

    agendaGatewaySpy.planificarItem.calls.reset();
    agendaGatewaySpy.desplanificarItem.calls.reset();

    component.onPlanSubmitted({
      mode: 'existing',
      tipo: 'ENFOQUE',
      titulo: '',
      itemId: 'task-1',
      pomodorosEstimados: 3,
      seriesTotales: 1,
      diasSemana: ['LUN', 'MAR', 'MIE', 'JUE', 'VIE', 'SAB', 'DOM'],
      scheduleInTimeline: true,
      faseDia: 'TARDE',
      horaProgramada: '16:30',
    });

    expect(agendaGatewaySpy.desplanificarItem).toHaveBeenCalledWith(mondayIso, 'ENFOQUE', 'task-1');
    expect(agendaGatewaySpy.planificarItem).toHaveBeenCalledWith('ENFOQUE', {
      itemId: 'task-1',
      fecha: mondayIso,
      faseDia: 'TARDE',
      horaProgramada: '16:30',
    });
    expect(component.isPlanDialogOpen()).toBeFalse();
  });

  it('orchestrates Container Transform when opening the dialog from a specific day/phase + cell button', () => {
    component.openAddForDay({ fecha: wednesdayIso, faseDia: 'TARDE' });

    expect(component.activeVtSource()).toBe('cell-add');
    expect(component.activeAddCellVtKey()).toBe(`${wednesdayIso}:TARDE`);
    expect(component.isPlanDialogOpen()).toBeTrue();
    expect(component.planDialogVtName()).toBe('dialog-transform');

    component.closePlanDialog();
    expect(component.isPlanDialogOpen()).toBeFalse();
    expect(component.activeVtSource()).toBeNull();
    expect(component.activeAddCellVtKey()).toBeNull();
  });

  it('triggers directional peer slide when turning weeks forward, backward, and returning to current week', () => {
    (stageOverlay.runPeerSlide as jasmine.Spy).calls.reset();

    component.shiftWeek(1);
    expect(stageOverlay.runPeerSlide).toHaveBeenCalledWith(
      'forward',
      jasmine.any(Function),
      jasmine.anything()
    );

    (stageOverlay.runPeerSlide as jasmine.Spy).calls.reset();
    component.goToCurrentWeek();
    expect(stageOverlay.runPeerSlide).toHaveBeenCalledWith(
      'backward',
      jasmine.any(Function),
      jasmine.anything()
    );

    (stageOverlay.runPeerSlide as jasmine.Spy).calls.reset();
    component.shiftWeek(-1);
    expect(stageOverlay.runPeerSlide).toHaveBeenCalledWith(
      'backward',
      jasmine.any(Function),
      jasmine.anything()
    );
  });
});
