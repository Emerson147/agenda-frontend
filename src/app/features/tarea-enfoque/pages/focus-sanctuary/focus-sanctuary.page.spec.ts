import { ComponentFixture, TestBed } from '@angular/core/testing';
import { of } from 'rxjs';
import { StageOverlayService } from '../../../../core/dialog/stage-overlay.service';
import { Idea } from '../../../../core/models/idea.model';
import { CicloActivoResponse, TareaEnfoque } from '../../../../core/models/tarea-enfoque.model';
import { FocusGatewayPort } from '../../../../core/ports/focus.gateway';
import { IdeaGatewayPort } from '../../../../core/ports/idea.gateway';
import { PracticanteGatewayPort } from '../../../../core/ports/practicante.gateway';
import { LayoutService } from '../../../../core/services/layout.service';
import { FocusSanctuaryPage } from './focus-sanctuary.page';

describe('FocusSanctuaryPage', () => {
  let fixture: ComponentFixture<FocusSanctuaryPage>;
  let component: FocusSanctuaryPage;
  let focusGatewaySpy: jasmine.SpyObj<FocusGatewayPort>;
  let ideaGatewaySpy: jasmine.SpyObj<IdeaGatewayPort>;
  let practicanteGatewaySpy: jasmine.SpyObj<PracticanteGatewayPort>;
  let stageOverlay: StageOverlayService;

  const sampleTask: TareaEnfoque = {
    id: 'task-1',
    titulo: 'Diseñar flujo de enfoque',
    pomodorosEstimados: 3,
    pomodorosCompletados: 1,
    completada: false,
  };

  const sampleIdea: Idea = {
    id: 'idea-1',
    contenido: 'Probar notificaciones de cierre',
    procesada: false,
  };

  function setup(activeCycle: CicloActivoResponse | null = null, tasks: TareaEnfoque[] = [sampleTask]): void {
    window.localStorage.removeItem('santuario:layout-prefs');
    window.localStorage.removeItem('santuario:practicante-profile');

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
    focusGatewaySpy.listTasks.and.returnValue(of(tasks));
    focusGatewaySpy.getActiveCycle.and.returnValue(of(activeCycle));
    focusGatewaySpy.createTask.and.returnValue(of(sampleTask));
    focusGatewaySpy.updateTask.and.callFake((id, req) =>
      of({ ...sampleTask, id, titulo: req.titulo, pomodorosEstimados: req.pomodorosEstimados })
    );
    focusGatewaySpy.startCycle.and.returnValue(of(void 0));
    focusGatewaySpy.interruptCycle.and.returnValue(of(void 0));
    focusGatewaySpy.completeCycle.and.returnValue(of(void 0));
    focusGatewaySpy.completeTask.and.returnValue(of({ ...sampleTask, completada: true }));
    focusGatewaySpy.deleteTask.and.returnValue(of(void 0));

    ideaGatewaySpy = jasmine.createSpyObj<IdeaGatewayPort>('IdeaGatewayPort', [
      'listPending',
      'create',
      'convert',
      'markProcessed',
      'delete',
    ]);
    ideaGatewaySpy.listPending.and.returnValue(of([sampleIdea]));
    ideaGatewaySpy.create.and.callFake((contenido) =>
      of({ id: 'idea-new', contenido, procesada: false })
    );
    ideaGatewaySpy.convert.and.returnValue(
      of({ id: 'task-from-idea', tipo: 'ENFOQUE', pomodorosEstimados: 2 })
    );
    ideaGatewaySpy.markProcessed.and.returnValue(of(void 0));

    practicanteGatewaySpy = jasmine.createSpyObj<PracticanteGatewayPort>('PracticanteGatewayPort', [
      'getProfile',
      'updateProfile',
    ]);

    TestBed.configureTestingModule({
      imports: [FocusSanctuaryPage],
      providers: [
        { provide: FocusGatewayPort, useValue: focusGatewaySpy },
        { provide: IdeaGatewayPort, useValue: ideaGatewaySpy },
        { provide: PracticanteGatewayPort, useValue: practicanteGatewaySpy },
      ],
    });

    stageOverlay = TestBed.inject(StageOverlayService);
    spyOn(stageOverlay, 'runViewTransition').and.callFake((update, cleanup) => {
      update();
      cleanup?.();
    });

    fixture = TestBed.createComponent(FocusSanctuaryPage);
    component = fixture.componentInstance;
    fixture.detectChanges();
  }

  afterEach(() => {
    window.localStorage.removeItem('santuario:layout-prefs');
    window.localStorage.removeItem('santuario:practicante-profile');
  });

  it('hydrates real tasks, ideas, hides duplicate queue for single active task, and removes legacy copy', () => {
    setup();
    const text = (fixture.nativeElement.textContent as string).toLowerCase();

    expect(text).toContain('santuario de enfoque');
    expect(text).not.toContain('21 de octubre');
    expect(text).not.toContain('what is your single focus');
    expect(text).not.toContain('viento en bambú');
    expect(text).not.toContain('otras intenciones en cola');
    expect(component.tituloTarea()).toBe(sampleTask.titulo);
    expect(component.ideaService.ideas().length).toBe(1);
  });

  it('renders only non-active pending tasks in the secondary queue', () => {
    const secondTask: TareaEnfoque = {
      id: 'task-2',
      titulo: 'Revisar endpoints de agenda',
      pomodorosEstimados: 2,
      pomodorosCompletados: 0,
      completada: false,
    };
    setup(null, [sampleTask, secondTask]);

    const text = fixture.nativeElement.textContent as string;
    expect(text).toContain('Otras intenciones en cola (1)');
    expect(text).toContain('Revisar endpoints de agenda');
  });

  it('recovers an F5-safe active cycle directly from GET /ciclo-activo', () => {
    setup({
      tareaId: sampleTask.id,
      tipo: 'ENFOQUE',
      duracionMinutos: 25,
      segundosRestantes: 785,
    });

    expect(component.tareaService.isPomodoroActivo()).toBeTrue();
    expect(component.timeLeft()).toBe(785);
    expect(component.maxTime()).toBe(1500);
  });

  it('reacts to LayoutService focus preferences and enables reset after +5m', () => {
    setup();
    const layout = TestBed.inject(LayoutService);

    layout.setFocusMinutes(50);
    fixture.detectChanges();
    expect(component.timeLeft()).toBe(50 * 60);
    expect(component.cycleModeOptions()[0].label).toContain('50m');

    component.addFiveMinutes();
    expect(component.hasCustomDuration()).toBeTrue();
    expect(component.timeLeft()).toBe(55 * 60);

    component.resetTimer();
    expect(component.hasCustomDuration()).toBeFalse();
    expect(component.timeLeft()).toBe(50 * 60);
  });

  it('starts a focus cycle and interrupts it via backend endpoint', () => {
    setup();

    component.handleStartStop();
    expect(focusGatewaySpy.startCycle).toHaveBeenCalledWith(sampleTask.id, {
      duracionMinutos: 25,
      tipo: 'ENFOQUE',
    });
    expect(component.tareaService.isPomodoroActivo()).toBeTrue();

    component.handleStartStop();
    expect(focusGatewaySpy.interruptCycle).toHaveBeenCalledWith(sampleTask.id);
    expect(component.tareaService.isPomodoroActivo()).toBeFalse();
  });

  it('validates empty focus title before creating or starting a cycle', () => {
    setup();
    component.onNewTask();
    component.handleStartStop();

    expect(focusGatewaySpy.createTask).not.toHaveBeenCalled();
    expect(focusGatewaySpy.startCycle).not.toHaveBeenCalled();
    expect(component.focusValidationError()).toContain('Define tu único foco');
  });

  it('converts an idea into a focus task and reloads the task queue', () => {
    setup();
    focusGatewaySpy.listTasks.calls.reset();

    component.onConvertIdea(sampleIdea);

    expect(ideaGatewaySpy.convert).toHaveBeenCalledWith(sampleIdea.id, {
      tipo: 'ENFOQUE',
      pomodorosEstimados: 2,
    });
    expect(focusGatewaySpy.listTasks).toHaveBeenCalledTimes(1);
  });

  it('uses shared M3 cards/dividers/text-fields and supports saving new or edited focus tasks', () => {
    setup();
    const hostEl = fixture.nativeElement as HTMLElement;

    expect(hostEl.querySelectorAll('m3-card').length).toBe(3);
    expect(hostEl.querySelectorAll('m3-divider').length).toBeGreaterThanOrEqual(1);
    expect(hostEl.querySelectorAll('m3-text-field').length).toBe(1);

    component.onFocusTitleChange('Pulir vista Cockpit M3');
    component.onSaveTask();
    expect(focusGatewaySpy.updateTask).toHaveBeenCalledWith(sampleTask.id, {
      titulo: 'Pulir vista Cockpit M3',
      pomodorosEstimados: 3,
    });

    component.onNewTask();
    component.onFocusTitleChange('Preparar módulo Agenda');
    component.onSaveTask();
    expect(focusGatewaySpy.createTask).toHaveBeenCalledWith({
      practicanteId: 'me',
      titulo: 'Preparar módulo Agenda',
      pomodorosEstimados: 2,
    });
  });

  it('advances FOCUS -> SHORT_BREAK -> FOCUS and enters LONG_BREAK after the 4th focus block', () => {
    jasmine.clock().install();
    try {
      const startTime = new Date('2026-12-12T18:00:00Z');
      jasmine.clock().mockDate(startTime);

      setup();
      expect(component.startActionLabel()).toBe('Iniciar enfoque');

      // 1st FOCUS completes -> SHORT_BREAK (5m)
      component.handleStartStop();
      jasmine.clock().tick(25 * 60 * 1000 + 600);
      fixture.detectChanges();

      expect(focusGatewaySpy.completeCycle).toHaveBeenCalledWith(sampleTask.id);
      expect(component.activeMode()).toBe('SHORT_BREAK');
      expect(component.timeLeft()).toBe(5 * 60);
      expect(component.startActionLabel()).toBe('Iniciar pausa corta');
      expect(component.sessionFocusCount()).toBe(1);

      // SHORT_BREAK completes -> back to FOCUS (25m)
      component.handleStartStop();
      expect(focusGatewaySpy.startCycle).toHaveBeenCalledWith(sampleTask.id, {
        duracionMinutos: 5,
        tipo: 'RECESO',
      });
      jasmine.clock().tick(5 * 60 * 1000 + 600);
      fixture.detectChanges();

      expect(component.activeMode()).toBe('FOCUS');
      expect(component.timeLeft()).toBe(25 * 60);
      expect(component.startActionLabel()).toBe('Iniciar enfoque');

      // 4th FOCUS block completes -> LONG_BREAK (15m)
      component.sessionFocusCount.set(3);
      component.handleStartStop();
      jasmine.clock().tick(25 * 60 * 1000 + 600);
      fixture.detectChanges();

      expect(component.activeMode()).toBe('LONG_BREAK');
      expect(component.timeLeft()).toBe(15 * 60);
      expect(component.startActionLabel()).toBe('Iniciar pausa larga');
      expect(component.sessionFocusCount()).toBe(4);
    } finally {
      jasmine.clock().uninstall();
    }
  });

  it('recovers a 15-minute backend RECESO cycle as LONG_BREAK F5-safe', () => {
    setup({
      tareaId: sampleTask.id,
      tipo: 'RECESO',
      duracionMinutos: 15,
      segundosRestantes: 620,
    });

    expect(component.activeMode()).toBe('LONG_BREAK');
    expect(component.timeLeft()).toBe(620);
    expect(component.maxTime()).toBe(15 * 60);
  });

  it('updates browser tab title while running and respects custom longBreakInterval', () => {
    jasmine.clock().install();
    const originalTitle = document.title;
    try {
      jasmine.clock().mockDate(new Date('2026-12-12T18:00:00Z'));
      setup();
      const layout = TestBed.inject(LayoutService);
      layout.setLongBreakInterval(3);
      layout.setShowTimerInTitle(true);

      component.sessionFocusCount.set(2);
      component.handleStartStop();
      fixture.detectChanges();

      expect(document.title).toContain('25:00 · Enfoque');

      jasmine.clock().tick(25 * 60 * 1000 + 600);
      fixture.detectChanges();

      expect(component.activeMode()).toBe('LONG_BREAK');
      expect(document.title).toBe(originalTitle || 'Santuario de Enfoque');
    } finally {
      document.title = originalTitle;
      jasmine.clock().uninstall();
    }
  });

  it('supports canceling +Nueva back to previous task, Zen immersion toggle, estimated end time, and safe reset guard while running', () => {
    setup();
    const el = fixture.nativeElement as HTMLElement;

    expect(el.textContent).toContain('Foco activo');
    expect(el.textContent).toContain('Termina');
    expect(el.textContent).not.toContain('America/Lima');
    expect(component.cycleModeOptions().map((o) => o.label)).toEqual([
      'Enfoque · 25m',
      'Corta · 5m',
      'Larga · 15m',
    ]);

    component.onNewTask();
    expect(component.tareaService.tareaActiva()).toBeNull();
    expect(component.canCancelNew()).toBeTrue();

    component.onCancelNewTask();
    expect(component.tareaService.tareaActiva()?.id).toBe(sampleTask.id);
    expect(component.canCancelNew()).toBeFalse();

    component.toggleZenMode();
    expect(stageOverlay.runViewTransition).toHaveBeenCalledWith(
      jasmine.any(Function),
      undefined,
      { rootClass: 'vt-sanctuary-zen' }
    );
    expect(component.zenMode()).toBeTrue();
    component.onWindowKeydown(new KeyboardEvent('keydown', { key: 'Escape' }));
    expect(component.zenMode()).toBeFalse();

    component.handleStartStop();
    expect(component.tareaService.isPomodoroActivo()).toBeTrue();
    component.resetTimer();
    expect(focusGatewaySpy.interruptCycle).not.toHaveBeenCalled();
    expect(component.tareaService.isPomodoroActivo()).toBeTrue();
  });
});
