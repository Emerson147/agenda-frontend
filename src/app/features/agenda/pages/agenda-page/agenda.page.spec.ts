import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { of } from 'rxjs';
import { StageOverlayService } from '../../../../core/dialog/stage-overlay.service';
import { AgendaDia, Recordatorio, RutinaDiaria } from '../../../../core/models/agenda.model';
import { TareaEnfoque } from '../../../../core/models/tarea-enfoque.model';
import { AgendaGatewayPort } from '../../../../core/ports/agenda.gateway';
import { FocusGatewayPort } from '../../../../core/ports/focus.gateway';
import { PracticanteGatewayPort } from '../../../../core/ports/practicante.gateway';
import { inferPhaseFromHour } from '../../components/agenda-plan-dialog/agenda-plan-dialog.component';
import { AgendaPage } from './agenda.page';

describe('AgendaPage', () => {
  let fixture: ComponentFixture<AgendaPage>;
  let component: AgendaPage;
  let router: Router;
  let stageOverlay: StageOverlayService;
  let agendaGatewaySpy: jasmine.SpyObj<AgendaGatewayPort>;
  let focusGatewaySpy: jasmine.SpyObj<FocusGatewayPort>;

  const sampleTask: TareaEnfoque = {
    id: 'task-1',
    titulo: 'Implementar módulo Agenda',
    pomodorosEstimados: 3,
    pomodorosCompletados: 1,
    completada: false,
  };

  const sampleReminder: Recordatorio = {
    id: 'rec-1',
    titulo: 'Comprar café',
    completado: false,
  };

  const sampleRoutine: RutinaDiaria = {
    id: 'rut-1',
    titulo: 'Flexiones',
    seriesTotales: 2,
    seriesCompletadasHoy: 0,
  };

  const sampleAgenda: AgendaDia = {
    fecha: '2026-12-12',
    diaCerrado: false,
    items: [
      {
        itemId: 'task-1',
        tipo: 'ENFOQUE',
        titulo: 'Implementar módulo Agenda',
        faseDia: 'TARDE',
        horaProgramada: '14:00',
        pomodorosCompletados: 1,
        pomodorosEstimados: 3,
      },
    ],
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
    agendaGatewaySpy.getAgendaDia.and.returnValue(of(sampleAgenda));
    agendaGatewaySpy.listRecordatorios.and.returnValue(of([sampleReminder]));
    agendaGatewaySpy.listRutinas.and.returnValue(of([sampleRoutine]));
    agendaGatewaySpy.createRecordatorio.and.returnValue(
      of({ id: 'rec-new', titulo: 'Pagar luz', completado: false })
    );
    agendaGatewaySpy.createRutina.and.returnValue(
      of({ id: 'rut-new', titulo: 'Despertar 6:00 am', seriesTotales: 1, seriesCompletadasHoy: 0 })
    );
    agendaGatewaySpy.planificarItem.and.returnValue(of(void 0));
    agendaGatewaySpy.getPreguntasCierre.and.returnValue(
      of(['¿Qué logré hoy?', '¿Qué despejar mañana?', '¿Prioridad de mañana?'])
    );
    agendaGatewaySpy.cerrarDia.and.returnValue(of(void 0));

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
        id: 'task-new',
        titulo: 'Diseñar arquitectura',
        pomodorosEstimados: 3,
        pomodorosCompletados: 0,
        completada: false,
      })
    );

    const practicanteSpy = jasmine.createSpyObj<PracticanteGatewayPort>('PracticanteGatewayPort', [
      'getProfile',
      'updateProfile',
    ]);

    TestBed.configureTestingModule({
      imports: [AgendaPage],
      providers: [
        provideRouter([]),
        { provide: AgendaGatewayPort, useValue: agendaGatewaySpy },
        { provide: FocusGatewayPort, useValue: focusGatewaySpy },
        { provide: PracticanteGatewayPort, useValue: practicanteSpy },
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

    fixture = TestBed.createComponent(AgendaPage);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  afterEach(() => {
    localStorage.removeItem('santuario:layout-prefs');
  });

  it('renders editorial Hobonichi flow, M3 cards + wavy progress without redundant FAB, and slides mobile peer tabs laterally', () => {
    const el = fixture.nativeElement as HTMLElement;
    expect(el.textContent).toContain('Flujo cronológico');
    expect(el.textContent).toContain('Agregar bloque');
    expect(el.textContent).toContain('Implementar módulo Agenda');
    expect(el.querySelectorAll('m3-card').length).toBe(3);
    expect(el.querySelector('m3-linear-progress')).toBeTruthy();
    expect(el.querySelector('m3-fab')).toBeNull();

    component.openPlanDialog({ faseDia: 'TARDE' });
    expect(component.isPlanDialogOpen()).toBeTrue();
    expect(component.planPreset()?.faseDia).toBe('TARDE');
    expect(component.planDialogVtName()).toBe('dialog-transform');
    component.closePlanDialog();

    component.onMobileTabChange(['ROUTINES']);
    expect(component.activeMobileTab()).toBe('ROUTINES');
    expect(stageOverlay.runPeerSlide).toHaveBeenCalledWith(
      'forward',
      jasmine.any(Function),
      jasmine.anything()
    );

    component.onMobileTabChange(['REMINDERS']);
    expect(component.activeMobileTab()).toBe('REMINDERS');
    expect(stageOverlay.runPeerSlide).toHaveBeenCalledWith(
      'forward',
      jasmine.any(Function),
      jasmine.anything()
    );

    component.onMobileTabChange(['FLOW']);
    expect(component.activeMobileTab()).toBe('FLOW');
    expect(stageOverlay.runPeerSlide).toHaveBeenCalledWith(
      'backward',
      jasmine.any(Function),
      jasmine.anything()
    );
  });

  it('orchestrates universal Container Transform for every dialog opener (plan dialog and close-day ritual)', () => {
    const el = fixture.nativeElement as HTMLElement;
    const addBtn = Array.from(el.querySelectorAll('button')).find((b) =>
      b.textContent?.includes('Agregar bloque')
    ) as HTMLButtonElement;
    const closeDayBtn = Array.from(el.querySelectorAll('button')).find((b) =>
      b.textContent?.includes('Cerrar día')
    ) as HTMLButtonElement;
    expect(addBtn).toBeTruthy();
    expect(closeDayBtn).toBeTruthy();

    component.openDesktopAddDialog(addBtn);
    expect(stageOverlay.runViewTransition).toHaveBeenCalledWith(
      jasmine.any(Function),
      undefined,
      { rootClass: 'vt-dialog-open' }
    );
    expect(component.isPlanDialogOpen()).toBeTrue();
    expect(component.planDialogVtName()).toBe('dialog-transform');

    component.closePlanDialog();
    expect(stageOverlay.runViewTransition).toHaveBeenCalledWith(
      jasmine.any(Function),
      jasmine.any(Function),
      { isExiting: true, rootClass: 'vt-dialog-close' }
    );
    expect(component.isPlanDialogOpen()).toBeFalse();
    expect(component.planDialogVtName()).toBeNull();

    component.openCloseDayDialog(closeDayBtn);
    expect(component.isCloseDayOpen()).toBeTrue();
    expect(component.closeDayDialogVtName()).toBe('dialog-transform');

    component.closeCloseDayDialog();
    expect(component.isCloseDayOpen()).toBeFalse();
    expect(component.closeDayDialogVtName()).toBeNull();
  });

  it('creates and schedules new focus tasks and habits in a single chained step', () => {
    component.onPlanSubmitted({
      mode: 'new',
      tipo: 'ENFOQUE',
      titulo: 'Diseñar arquitectura',
      itemId: '',
      pomodorosEstimados: 3,
      seriesTotales: 1,
      diasSemana: ['LUN', 'MAR', 'MIE', 'JUE', 'VIE', 'SAB', 'DOM'],
      scheduleInTimeline: true,
      faseDia: 'TARDE',
      horaProgramada: '15:00',
    });

    expect(focusGatewaySpy.createTask).toHaveBeenCalledWith({
      practicanteId: 'me',
      titulo: 'Diseñar arquitectura',
      pomodorosEstimados: 3,
    });
    expect(agendaGatewaySpy.planificarItem).toHaveBeenCalledWith('ENFOQUE', {
      itemId: 'task-new',
      fecha: component.agendaService.selectedDate(),
      faseDia: 'TARDE',
      horaProgramada: '15:00',
    });

    component.onPlanSubmitted({
      mode: 'new',
      tipo: 'RUTINA',
      titulo: 'Despertar 6:00 am',
      itemId: '',
      pomodorosEstimados: 2,
      seriesTotales: 1,
      diasSemana: ['LUN', 'MIE', 'VIE'],
      scheduleInTimeline: true,
      faseDia: 'MANANA',
      horaProgramada: '06:00',
    });

    expect(agendaGatewaySpy.createRutina).toHaveBeenCalledWith('Despertar 6:00 am', 1, [
      'LUN',
      'MIE',
      'VIE',
    ]);
    expect(agendaGatewaySpy.planificarItem).toHaveBeenCalledWith('RUTINA', {
      itemId: 'rut-new',
      fecha: component.agendaService.selectedDate(),
      faseDia: 'MANANA',
      horaProgramada: '06:00',
    });
  });

  it('creates a reminder without scheduling when scheduleInTimeline is false', () => {
    component.onPlanSubmitted({
      mode: 'new',
      tipo: 'RECORDATORIO',
      titulo: 'Pagar luz',
      itemId: '',
      pomodorosEstimados: 2,
      seriesTotales: 1,
      diasSemana: ['LUN', 'MAR', 'MIE', 'JUE', 'VIE', 'SAB', 'DOM'],
      scheduleInTimeline: false,
      faseDia: 'MANANA',
      horaProgramada: '08:00',
    });

    expect(agendaGatewaySpy.createRecordatorio).toHaveBeenCalledWith('Pagar luz');
    expect(agendaGatewaySpy.planificarItem).not.toHaveBeenCalled();
  });

  it('infers day phase automatically from the chosen hour', () => {
    expect(inferPhaseFromHour('06:30')).toBe('MANANA');
    expect(inferPhaseFromHour('14:00')).toBe('TARDE');
    expect(inferPhaseFromHour('21:15')).toBe('NOCHE');
    expect(inferPhaseFromHour('01:00')).toBe('NOCHE');
    expect(inferPhaseFromHour('')).toBeNull();
  });

  it('selects scheduled focus task and navigates to /sanctuary when clicking Enfocar', () => {
    component.onFocusScheduledItem(sampleAgenda.items[0]);
    expect(component.tareaService.tareaActiva()?.id).toBe('task-1');
    expect(router.navigate).toHaveBeenCalledWith(['/sanctuary']);
  });

  it('schedules an existing reminder block via quick plan and closes the day with reflections', () => {
    component.onQuickPlanReminder(sampleReminder);
    expect(component.isPlanDialogOpen()).toBeTrue();
    expect(component.planPreset()).toEqual({
      tipo: 'RECORDATORIO',
      mode: 'existing',
      itemId: 'rec-1',
      faseDia: 'MANANA',
      scheduleInTimeline: true,
    });

    component.onPlanSubmitted({
      mode: 'existing',
      tipo: 'RECORDATORIO',
      titulo: '',
      itemId: 'rec-1',
      pomodorosEstimados: 2,
      seriesTotales: 1,
      diasSemana: ['LUN', 'MAR', 'MIE', 'JUE', 'VIE', 'SAB', 'DOM'],
      scheduleInTimeline: true,
      faseDia: 'MANANA',
      horaProgramada: '08:00',
    });
    expect(agendaGatewaySpy.planificarItem).toHaveBeenCalledWith('RECORDATORIO', {
      itemId: 'rec-1',
      fecha: component.agendaService.selectedDate(),
      faseDia: 'MANANA',
      horaProgramada: '08:00',
    });

    component.openCloseDayDialog();
    component.updateReflection('¿Qué logré hoy?', 'Validé Agenda Mobile-First');
    component.confirmCloseDay();

    expect(agendaGatewaySpy.cerrarDia).toHaveBeenCalledWith({
      fecha: component.agendaService.selectedDate(),
      reflexiones: [{ pregunta: '¿Qué logré hoy?', respuesta: 'Validé Agenda Mobile-First' }],
    });
    expect(component.agendaService.diaCerrado()).toBeTrue();
  });

  it('renders Hobonichi editorial date header, 7-day week strip, and navigates directly on day tap', () => {
    const el = fixture.nativeElement as HTMLElement;
    const meta = component.selectedDateMeta();
    expect(el.querySelector('h1')?.textContent).toContain(meta.weekday);
    expect(el.textContent).toContain(String(meta.dayNumber));

    const stripButtons = el.querySelectorAll('[aria-label="Días de la semana"] button');
    expect(stripButtons.length).toBe(7);

    const initialDate = component.agendaService.selectedDate();
    const otherDay = component.weekStripDays().find((d) => !d.isSelected);
    expect(otherDay).toBeTruthy();

    agendaGatewaySpy.getAgendaDia.calls.reset();
    (stageOverlay.runPeerSlide as jasmine.Spy).calls.reset();
    component.selectDate(otherDay!.iso);
    expect(agendaGatewaySpy.getAgendaDia).toHaveBeenCalledWith(otherDay!.iso);
    expect(stageOverlay.runPeerSlide).toHaveBeenCalledWith(
      otherDay!.iso > initialDate ? 'forward' : 'backward',
      jasmine.any(Function),
      jasmine.anything()
    );

    agendaGatewaySpy.getAgendaDia.calls.reset();
    (stageOverlay.runPeerSlide as jasmine.Spy).calls.reset();
    component.selectDate(otherDay!.iso);
    expect(agendaGatewaySpy.getAgendaDia).not.toHaveBeenCalled();
    expect(stageOverlay.runPeerSlide).not.toHaveBeenCalled();

    component.shiftDate(-1);
    expect(stageOverlay.runPeerSlide).toHaveBeenCalledWith(
      'backward',
      jasmine.any(Function),
      jasmine.anything()
    );
  });

  it('uses honest dayProgress unitLabel (bloques vs hábitos) depending on scheduled items', () => {
    expect(component.dayProgress().unitLabel).toBe('bloque');

    agendaGatewaySpy.getAgendaDia.and.returnValue(
      of({
        fecha: component.agendaService.selectedDate(),
        diaCerrado: false,
        items: [],
        reflexiones: [],
      })
    );
    component.agendaService.changeDate(component.agendaService.selectedDate()).subscribe();
    fixture.detectChanges();

    expect(component.dayProgress().total).toBe(1);
    expect(component.dayProgress().unitLabel).toBe('hábito');
  });

  it('always renders the 3-phase Hobonichi timeline with free-phase slots, night journal footer, and full Recordatorio labels', () => {
    const el = fixture.nativeElement as HTMLElement;
    expect(el.textContent).toContain('Mañana');
    expect(el.textContent).toContain('Tarde');
    expect(el.textContent).toContain('Noche');
    expect(el.textContent).toContain('Franja libre');
    expect(el.textContent).toContain('Cierre nocturno');
    expect(el.textContent).toContain('Recordatorios');

    component.openPlanDialog({ tipo: 'RECORDATORIO' });
    fixture.detectChanges();
    expect(el.textContent).toContain('Recordatorio');
  });
});
