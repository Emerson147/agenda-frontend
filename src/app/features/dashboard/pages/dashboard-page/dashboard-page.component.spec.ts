import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { of } from 'rxjs';
import { HistorialDia, RutinaDiaria } from '../../../../core/models/agenda.model';
import { TareaEnfoque } from '../../../../core/models/tarea-enfoque.model';
import { AgendaGatewayPort } from '../../../../core/ports/agenda.gateway';
import { FocusGatewayPort } from '../../../../core/ports/focus.gateway';
import { PracticanteGatewayPort } from '../../../../core/ports/practicante.gateway';
import { formatLocalIsoDate, shiftIsoDate } from '../../../../core/services/agenda.service';
import { DashboardPageComponent } from './dashboard-page.component';

describe('DashboardPageComponent (Real Habit Tracker & Night Journal)', () => {
  let fixture: ComponentFixture<DashboardPageComponent>;
  let component: DashboardPageComponent;
  let router: Router;
  let agendaGatewaySpy: jasmine.SpyObj<AgendaGatewayPort>;
  let focusGatewaySpy: jasmine.SpyObj<FocusGatewayPort>;

  const today = formatLocalIsoDate(new Date());
  const yesterday = shiftIsoDate(today, -1);

  const sampleTask: TareaEnfoque = {
    id: 'task-1',
    titulo: 'Auditoría de arquitectura limpia',
    pomodorosEstimados: 3,
    pomodorosCompletados: 1,
    completada: false,
  };

  const sampleRoutine: RutinaDiaria = {
    id: 'rut-1',
    titulo: 'Despertar a las 6:00',
    seriesTotales: 1,
    seriesCompletadasHoy: 0,
  };

  const sampleHistory: HistorialDia[] = [
    {
      fecha: yesterday,
      diaCerrado: true,
      itemsCompletados: 2,
      itemsTotales: 2,
      reflexiones: [{ pregunta: '¿Qué logré hoy?', respuesta: 'Cumplí calistenia y enfoque' }],
    },
  ];

  beforeEach(async () => {
    window.localStorage.removeItem('santuario:layout-prefs');
    window.localStorage.removeItem('santuario:theme-prefs');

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
    agendaGatewaySpy.listRutinas.and.returnValue(of([sampleRoutine]));
    agendaGatewaySpy.markRutinaSeries.and.returnValue(of(void 0));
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
    focusGatewaySpy.listTasks.and.returnValue(of([sampleTask]));

    const practicanteSpy = jasmine.createSpyObj<PracticanteGatewayPort>('PracticanteGatewayPort', [
      'getProfile',
      'updateProfile',
    ]);

    await TestBed.configureTestingModule({
      imports: [DashboardPageComponent],
      providers: [
        provideRouter([]),
        { provide: AgendaGatewayPort, useValue: agendaGatewaySpy },
        { provide: FocusGatewayPort, useValue: focusGatewaySpy },
        { provide: PracticanteGatewayPort, useValue: practicanteSpy },
      ],
    }).compileComponents();

    router = TestBed.inject(Router);
    spyOn(router, 'navigate').and.resolveTo(true);

    fixture = TestBed.createComponent(DashboardPageComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('renders 4 real M3 cards (Tracker, Pulso, Diario nocturno, Enfoques) without mock placeholders', () => {
    const el = fixture.nativeElement as HTMLElement;

    expect(el.querySelector('h1')).not.toBeNull();
    expect(el.querySelectorAll('m3-card').length).toBe(4);
    expect(el.textContent).toContain('Tracker de constancia');
    expect(el.textContent).toContain('Pulso de constancia');
    expect(el.textContent).toContain('Diario nocturno');
    expect(el.textContent).toContain('Cumplí calistenia y enfoque');
    expect(el.textContent).toContain('Auditoría de arquitectura limpia');
    expect(el.textContent).not.toContain('Slot 4');
    expect(el.textContent).not.toContain('488h');
  });

  it('switches history window (7 / 14 / 30 days) and marks micro-habits directly from Tracker', () => {
    agendaGatewaySpy.getHistorial.calls.reset();

    component.onRangeChange(['7']);
    expect(component.state.selectedRange()).toBe(7);
    expect(agendaGatewaySpy.getHistorial).toHaveBeenCalledTimes(1);

    component.onMarkHabitSeries('rut-1');
    expect(agendaGatewaySpy.markRutinaSeries).toHaveBeenCalledWith('rut-1', today);
    expect(component.snackbarOpen()).toBeTrue();
  });

  it('opens selected day in /agenda and launches focus task in /sanctuary', () => {
    component.onOpenAgendaDate(yesterday);
    expect(router.navigate).toHaveBeenCalledWith(['/agenda']);

    component.onLaunchTask(sampleTask);
    expect(router.navigate).toHaveBeenCalledWith(['/sanctuary']);
  });
});
