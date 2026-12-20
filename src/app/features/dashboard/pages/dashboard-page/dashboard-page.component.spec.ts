import { ComponentFixture, TestBed } from '@angular/core/testing';
import { By } from '@angular/platform-browser';
import { provideRouter, Router } from '@angular/router';
import { of } from 'rxjs';
import { StageOverlayService } from '../../../../core/dialog/stage-overlay.service';
import { HistorialDia, Recordatorio, RutinaDiaria } from '../../../../core/models/agenda.model';
import { Idea } from '../../../../core/models/idea.model';
import { TareaEnfoque } from '../../../../core/models/tarea-enfoque.model';
import { AgendaGatewayPort } from '../../../../core/ports/agenda.gateway';
import { FocusGatewayPort } from '../../../../core/ports/focus.gateway';
import { IdeaGatewayPort } from '../../../../core/ports/idea.gateway';
import { PracticanteGatewayPort } from '../../../../core/ports/practicante.gateway';
import { formatLocalIsoDate, shiftIsoDate } from '../../../../core/services/agenda.service';
import { DashboardFocusSummaryComponent } from '../../components/dashboard-focus-summary/dashboard-focus-summary.component';
import { DashboardHabitTrackerComponent } from '../../components/dashboard-habit-tracker/dashboard-habit-tracker.component';
import { DashboardPageComponent } from './dashboard-page.component';

describe('DashboardPageComponent (Zen 2.0 Two-Column Dashboard)', () => {
  let fixture: ComponentFixture<DashboardPageComponent>;
  let component: DashboardPageComponent;
  let router: Router;
  let agendaGatewaySpy: jasmine.SpyObj<AgendaGatewayPort>;
  let focusGatewaySpy: jasmine.SpyObj<FocusGatewayPort>;
  let ideaGatewaySpy: jasmine.SpyObj<IdeaGatewayPort>;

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

  const sampleReminder: Recordatorio = {
    id: 'rec-1',
    titulo: 'Pagar el recibo de agua',
    completado: false,
  };

  const sampleIdea: Idea = {
    id: 'idea-1',
    contenido: 'Explorar métricas de sueño en cierre nocturno',
    procesada: false,
  };

  const sampleHistory: HistorialDia[] = [
    {
      fecha: yesterday,
      diaCerrado: true,
      itemsCompletados: 2,
      itemsTotales: 2,
      reflexiones: [{ pregunta: '¿Qué logré hoy?', respuesta: 'Cumplí calistenia y enfoque' }],
      items: [
        { itemId: 'm1', tipo: 'RUTINA', titulo: 'Despertar a las 6:00', faseDia: 'MANANA', completado: true },
        { itemId: 't1', tipo: 'ENFOQUE', titulo: 'Código', faseDia: 'TARDE', completado: true },
      ],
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
      of({
        fecha: today,
        diaCerrado: false,
        items: [
          {
            itemId: 'task-1',
            tipo: 'ENFOQUE',
            titulo: 'Auditoría de arquitectura limpia',
            faseDia: 'NOCHE',
            horaProgramada: '23:50',
            completado: false,
          },
        ],
        reflexiones: [],
      })
    );
    agendaGatewaySpy.listRecordatorios.and.returnValue(of([sampleReminder]));
    agendaGatewaySpy.completeRecordatorio.and.returnValue(of(void 0));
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

    ideaGatewaySpy = jasmine.createSpyObj<IdeaGatewayPort>('IdeaGatewayPort', [
      'listPending',
      'create',
      'convert',
      'markProcessed',
      'delete',
    ]);
    ideaGatewaySpy.listPending.and.returnValue(of([sampleIdea]));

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
        { provide: IdeaGatewayPort, useValue: ideaGatewaySpy },
        { provide: PracticanteGatewayPort, useValue: practicanteSpy },
      ],
    }).compileComponents();

    router = TestBed.inject(Router);
    spyOn(router, 'navigate').and.resolveTo(true);

    const stageOverlay = TestBed.inject(StageOverlayService);
    spyOn(stageOverlay, 'runPeerSlide').and.callFake((_dir, update) => {
      update();
    });

    fixture = TestBed.createComponent(DashboardPageComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('renders Zen 2.0 two-column dashboard without legacy Pulso or duplicated header links', () => {
    const el = fixture.nativeElement as HTMLElement;
    const header = el.querySelector('header');

    expect(el.querySelector('h1')).not.toBeNull();
    expect(header?.querySelectorAll('a').length).toBe(0);
    // 3 tonal cards + Habits + PhaseEnergy + Rhythm + ProfileRail + Tray + Journal = 9 cards
    expect(el.querySelectorAll('m3-card').length).toBe(9);
    expect(el.textContent).toContain('Cumplimiento');
    expect(el.textContent).toContain('Racha activa');
    expect(el.textContent).toContain('Enfoque profundo');
    expect(el.textContent).toContain('Hábitos de hoy');
    expect(el.textContent).toContain('Despertar a las 6:00');
    expect(el.textContent).toContain('Energía por franja');
    expect(el.textContent).toContain('Ritmo diario');
    expect(el.textContent).toContain('Esta semana');
    expect(el.textContent).toContain('Bandeja rápida');
    expect(el.textContent).toContain('Diario nocturno');
    expect(el.textContent).toContain('Cumplí calistenia y enfoque');
    expect(el.textContent).not.toContain('Pulso de constancia');
    expect(el.querySelector('a[href="/calendar"]')).not.toBeNull();
  });

  it('shows floating hover popover on rhythm bars without giant column backgrounds', () => {
    const chartDebug = fixture.debugElement.query(By.directive(DashboardHabitTrackerComponent));
    const chart = chartDebug.componentInstance as DashboardHabitTrackerComponent;

    expect(fixture.nativeElement.querySelector('[role="tooltip"]')).toBeNull();

    chart.onBarEnter(chart.days().length - 2);
    fixture.detectChanges();

    const tooltip = fixture.nativeElement.querySelector('[role="tooltip"]') as HTMLElement | null;
    expect(tooltip).not.toBeNull();
    expect(tooltip?.textContent).toContain('100%');
    expect(tooltip?.textContent).toContain('2/2 bloques');
  });

  it('switches Bandeja rápida tabs cleanly with native badges and without misleading checkmarks', () => {
    const trayDebug = fixture.debugElement.query(By.directive(DashboardFocusSummaryComponent));
    const tray = trayDebug.componentInstance as DashboardFocusSummaryComponent;
    const trayEl = trayDebug.nativeElement as HTMLElement;

    expect(tray.activeTab()).toBe('focus');
    expect(trayEl.querySelectorAll('.m3-btn-group-badge').length).toBe(3);
    expect(trayEl.textContent).toContain('Recordatorios');
    expect(trayEl.textContent).not.toContain('check');
    expect((fixture.nativeElement as HTMLElement).textContent).not.toContain('America/');
    expect((fixture.nativeElement as HTMLElement).textContent).toContain(
      'Auditoría de arquitectura limpia'
    );

    tray.onTabChange(['ideas']);
    fixture.detectChanges();
    expect((fixture.nativeElement as HTMLElement).textContent).toContain(
      'Explorar métricas de sueño en cierre nocturno'
    );

    tray.onTabChange(['reminders']);
    fixture.detectChanges();
    expect((fixture.nativeElement as HTMLElement).textContent).toContain(
      'Pagar el recibo de agua'
    );
  });

  it('marks a pending habit directly from Hábitos de hoy via AgendaService', () => {
    const el = fixture.nativeElement as HTMLElement;
    const habitBtn = el.querySelector(
      'button[aria-label*="Registrar avance en Despertar a las 6:00"]'
    ) as HTMLButtonElement | null;

    expect(habitBtn).not.toBeNull();
    habitBtn?.click();
    fixture.detectChanges();

    expect(agendaGatewaySpy.markRutinaSeries).toHaveBeenCalledWith('rut-1', today);
    expect(component.state.habitsTodaySummary().completed).toBe(1);
    expect(el.textContent).toContain('Rutinas recurrentes de hoy completadas');
    expect(component.snackbarOpen()).toBeTrue();
  });

  it('completes a pending reminder directly from Bandeja rápida via AgendaService', () => {
    const trayDebug = fixture.debugElement.query(By.directive(DashboardFocusSummaryComponent));
    const tray = trayDebug.componentInstance as DashboardFocusSummaryComponent;

    tray.onTabChange(['reminders']);
    fixture.detectChanges();

    const reminderBtn = (fixture.nativeElement as HTMLElement).querySelector(
      'button[aria-label*="Completar recordatorio Pagar el recibo de agua"]'
    ) as HTMLButtonElement | null;

    expect(reminderBtn).not.toBeNull();
    reminderBtn?.click();
    fixture.detectChanges();

    expect(agendaGatewaySpy.completeRecordatorio).toHaveBeenCalledWith('rec-1');
    expect(component.state.pendingReminders().length).toBe(0);
    expect(component.snackbarOpen()).toBeTrue();
  });

  it('switches history window (7 / 14 / 30 days) with a single historial request', () => {
    agendaGatewaySpy.getHistorial.calls.reset();

    component.onRangeChange(['7']);
    expect(component.state.selectedRange()).toBe(7);
    expect(agendaGatewaySpy.getHistorial).toHaveBeenCalledTimes(1);
  });

  it('activates protagonist CTA, opens selected day in /agenda, and launches focus task in /sanctuary', () => {
    component.onActivateNow(component.state.nowSnapshot());
    expect(router.navigate).toHaveBeenCalledWith(['/sanctuary']);

    component.onOpenAgendaDate(yesterday);
    expect(router.navigate).toHaveBeenCalledWith(['/agenda']);

    component.onLaunchTask(sampleTask);
    expect(router.navigate).toHaveBeenCalledWith(['/sanctuary']);
  });
});
