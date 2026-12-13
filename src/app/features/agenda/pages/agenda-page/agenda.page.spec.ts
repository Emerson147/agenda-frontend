import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { of } from 'rxjs';
import { AgendaDia, Recordatorio, RutinaDiaria } from '../../../../core/models/agenda.model';
import { TareaEnfoque } from '../../../../core/models/tarea-enfoque.model';
import { AgendaGatewayPort } from '../../../../core/ports/agenda.gateway';
import { FocusGatewayPort } from '../../../../core/ports/focus.gateway';
import { PracticanteGatewayPort } from '../../../../core/ports/practicante.gateway';
import { AgendaPage } from './agenda.page';

describe('AgendaPage', () => {
  let fixture: ComponentFixture<AgendaPage>;
  let component: AgendaPage;
  let router: Router;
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

    fixture = TestBed.createComponent(AgendaPage);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('renders M3 cards, loads timeline, routines, and reminders, and switches mobile tabs', () => {
    const el = fixture.nativeElement as HTMLElement;
    expect(el.textContent).toContain('Agenda del día');
    expect(el.textContent).toContain('Implementar módulo Agenda');
    expect(el.querySelectorAll('m3-card').length).toBe(3);

    component.onMobileTabChange(['ROUTINES']);
    expect(component.activeMobileTab()).toBe('ROUTINES');

    component.onMobileTabChange(['REMINDERS']);
    expect(component.activeMobileTab()).toBe('REMINDERS');
  });

  it('selects scheduled focus task and navigates to /sanctuary when clicking Enfocar', () => {
    component.onFocusScheduledItem(sampleAgenda.items[0]);
    expect(component.tareaService.tareaActiva()?.id).toBe('task-1');
    expect(router.navigate).toHaveBeenCalledWith(['/sanctuary']);
  });

  it('schedules a reminder block and closes the day with reflections', () => {
    component.onQuickPlanReminder(sampleReminder);
    expect(component.isPlanDialogOpen()).toBeTrue();
    expect(component.planType()).toBe('RECORDATORIO');
    expect(component.planItemId()).toBe('rec-1');

    component.confirmPlan();
    expect(agendaGatewaySpy.planificarItem).toHaveBeenCalledWith('RECORDATORIO', {
      itemId: 'rec-1',
      fecha: component.agendaService.selectedDate(),
      faseDia: 'MANANA',
      horaProgramada: '09:00',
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
