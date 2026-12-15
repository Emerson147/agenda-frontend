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

    fixture = TestBed.createComponent(AgendaPage);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  afterEach(() => {
    localStorage.removeItem('santuario:layout-prefs');
  });

  it('renders editorial Stitch flow, M3 cards + wavy progress + desktop CTA & mobile-only FAB', () => {
    const el = fixture.nativeElement as HTMLElement;
    expect(el.textContent).toContain('Flujo cronológico');
    expect(el.textContent).toContain('Agregar bloque');
    expect(el.textContent).toContain('Implementar módulo Agenda');
    expect(el.querySelectorAll('m3-card').length).toBe(3);
    expect(el.querySelector('m3-linear-progress')).toBeTruthy();
    expect(el.querySelector('m3-fab')).toBeTruthy();
    expect(component.fabPositionClass()).toContain('lg:hidden');

    component.openPlanDialog({ faseDia: 'TARDE' });
    expect(component.isPlanDialogOpen()).toBeTrue();
    expect(component.planPreset()?.faseDia).toBe('TARDE');
    expect(component.planDialogVtName()).toBeNull();
    component.closePlanDialog();

    component.onMobileTabChange(['ROUTINES']);
    expect(component.activeMobileTab()).toBe('ROUTINES');

    component.onMobileTabChange(['REMINDERS']);
    expect(component.activeMobileTab()).toBe('REMINDERS');
  });

  it('orchestrates Container Transform ownership exclusively for mobile FAB and desktop Add CTA', () => {
    component.openDesktopAddDialog();
    expect(stageOverlay.runViewTransition).toHaveBeenCalledWith(
      jasmine.any(Function),
      undefined,
      { rootClass: 'vt-dialog-open' }
    );
    expect(component.isPlanDialogOpen()).toBeTrue();
    expect(component.activeVtSource()).toBe('desktop-add');
    expect(component.desktopAddVtName()).toBeNull();
    expect(component.desktopAddInvisible()).toBeTrue();
    expect(component.planDialogVtName()).toBe('dialog-transform');
    expect(component.planDialogManagedClose()).toBeTrue();

    component.closePlanDialog();
    expect(component.isPlanDialogOpen()).toBeFalse();
    expect(component.activeVtSource()).toBeNull();

    component.openFabDialog();
    expect(component.isPlanDialogOpen()).toBeTrue();
    expect(component.activeVtSource()).toBe('fab');
    expect(component.fabVtName()).toBeNull();
    expect(component.fabInvisible()).toBeTrue();
    expect(component.planDialogVtName()).toBe('dialog-transform');

    component.closePlanDialog();
    expect(stageOverlay.runViewTransition).toHaveBeenCalledWith(
      jasmine.any(Function),
      jasmine.any(Function),
      { isExiting: true, rootClass: 'vt-dialog-close' }
    );
    expect(component.isPlanDialogOpen()).toBeFalse();
    expect(component.activeVtSource()).toBeNull();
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
});
