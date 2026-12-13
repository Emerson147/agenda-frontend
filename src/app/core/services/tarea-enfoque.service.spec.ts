import { TestBed } from '@angular/core/testing';
import { of, throwError } from 'rxjs';
import { CicloActivoResponse, TareaEnfoque } from '../models/tarea-enfoque.model';
import { FocusGatewayPort } from '../ports/focus.gateway';
import { TareaEnfoqueService } from './tarea-enfoque.service';

describe('TareaEnfoqueService (Port + F5-Safe + Optimistic Rollback)', () => {
  let service: TareaEnfoqueService;
  let cachedTask: TareaEnfoque | null;
  let gatewaySpy: jasmine.SpyObj<FocusGatewayPort>;

  const initialTask: TareaEnfoque = {
    id: 'task-initial',
    practicanteId: 'user-1',
    titulo: 'Leer documentación M3',
    pomodorosEstimados: 2,
    pomodorosCompletados: 1,
    completada: false,
  };

  beforeEach(() => {
    cachedTask = initialTask;
    gatewaySpy = jasmine.createSpyObj<FocusGatewayPort>('FocusGatewayPort', [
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
    gatewaySpy.loadCachedTask.and.callFake(() => cachedTask);
    gatewaySpy.saveCachedTask.and.callFake((task) => {
      cachedTask = task;
    });
    gatewaySpy.listTasks.and.returnValue(of([initialTask]));
    gatewaySpy.getActiveCycle.and.returnValue(of(null));

    TestBed.configureTestingModule({
      providers: [TareaEnfoqueService, { provide: FocusGatewayPort, useValue: gatewaySpy }],
    });

    service = TestBed.inject(TareaEnfoqueService);
  });

  it('hydrates initial task from FocusGatewayPort cache', () => {
    expect(service.tareaActiva()).toEqual(initialTask);
  });

  it('commits new task returned by FocusGatewayPort.createTask', () => {
    const saved: TareaEnfoque = {
      id: 'task-server',
      practicanteId: 'user-1',
      titulo: 'Escribir pruebas',
      pomodorosEstimados: 3,
      pomodorosCompletados: 0,
      completada: false,
    };
    gatewaySpy.createTask.and.returnValue(of(saved));

    service.crearTarea('user-1', 'Escribir pruebas', 3).subscribe();

    expect(service.tareaActiva()).toEqual(saved);
    expect(cachedTask).toEqual(saved);
    expect(service.error()).toBeNull();
  });

  it('rolls back previous task snapshot if FocusGatewayPort.createTask fails', () => {
    gatewaySpy.createTask.and.returnValue(throwError(() => new Error('HTTP 503')));

    service.crearTarea('user-1', 'Fallo de red', 1).subscribe({
      error: () => {},
    });

    expect(service.tareaActiva()).toEqual(initialTask);
    expect(cachedTask).toEqual(initialTask);
    expect(service.isLoading()).toBeFalse();
    expect(service.error()).toContain('HTTP 503');
  });

  it('rolls back completed cycle counter if FocusGatewayPort.completeCycle fails with 400', () => {
    gatewaySpy.completeCycle.and.returnValue(throwError(() => ({ status: 400 })));

    service.completarCiclo(initialTask.id, 'ENFOQUE').subscribe({
      error: () => {},
    });

    expect(service.tareaActiva()?.pomodorosCompletados).toBe(1);
    expect(service.error()).toContain('duración mínima');
  });

  it('increments pomodorosCompletados for ENFOQUE but keeps it unchanged for RECESO', () => {
    gatewaySpy.startCycle.and.returnValue(of(void 0));
    gatewaySpy.completeCycle.and.returnValue(of(void 0));

    service.iniciarCiclo(initialTask.id, 5, 'RECESO').subscribe();
    service.completarCiclo(initialTask.id).subscribe();
    expect(service.tareaActiva()?.pomodorosCompletados).toBe(1);

    service.iniciarCiclo(initialTask.id, 25, 'ENFOQUE').subscribe();
    service.completarCiclo(initialTask.id).subscribe();
    expect(service.tareaActiva()?.pomodorosCompletados).toBe(2);
  });

  it('recovers an in-progress cycle F5-safe via sincronizarCicloActivo()', () => {
    const runningCycle: CicloActivoResponse = {
      tareaId: 'task-recovered',
      tituloTarea: 'Auditar arquitectura hexagonal',
      tipo: 'ENFOQUE',
      duracionMinutos: 25,
      segundosRestantes: 940,
    };
    gatewaySpy.getActiveCycle.and.returnValue(of(runningCycle));

    service.sincronizarCicloActivo().subscribe();

    expect(service.isPomodoroActivo()).toBeTrue();
    expect(service.cicloActivo()).toEqual(runningCycle);
    expect(service.tareaActiva()?.id).toBe('task-recovered');
    expect(service.tareaActiva()?.titulo).toBe('Auditar arquitectura hexagonal');
  });

  it('interrupts active cycle and clears running state', () => {
    gatewaySpy.startCycle.and.returnValue(of(void 0));
    gatewaySpy.interruptCycle.and.returnValue(of(void 0));

    service.iniciarCiclo(initialTask.id, 25, 'ENFOQUE').subscribe();
    expect(service.isPomodoroActivo()).toBeTrue();

    service.interrumpirCiclo(initialTask.id).subscribe();
    expect(gatewaySpy.interruptCycle).toHaveBeenCalledWith(initialTask.id);
    expect(service.isPomodoroActivo()).toBeFalse();
    expect(service.cicloActivo()).toBeNull();
  });

  it('surfaces 409 Conflict message when starting a concurrent cycle or deleting an active task', () => {
    gatewaySpy.startCycle.and.returnValue(throwError(() => ({ status: 409 })));
    service.iniciarCiclo(initialTask.id, 25, 'ENFOQUE').subscribe({ error: () => {} });
    expect(service.isPomodoroActivo()).toBeFalse();
    expect(service.error()).toContain('ciclo activo');

    gatewaySpy.deleteTask.and.returnValue(throwError(() => ({ status: 409 })));
    service.eliminarTarea(initialTask.id).subscribe({ error: () => {} });
    expect(service.error()).toContain('No puedes eliminar una tarea mientras tiene un ciclo activo');
  });

  it('completes the active task and promotes the next pending task from the queue', () => {
    const secondTask: TareaEnfoque = {
      id: 'task-2',
      titulo: 'Revisar PRs',
      pomodorosEstimados: 1,
      pomodorosCompletados: 0,
      completada: false,
    };
    gatewaySpy.listTasks.and.returnValue(of([initialTask, secondTask]));
    gatewaySpy.completeTask.and.returnValue(of({ ...initialTask, completada: true }));

    service.cargarTareas().subscribe();
    service.completarTarea(initialTask.id).subscribe();

    expect(service.tareaActiva()?.id).toBe('task-2');
    expect(service.tareasPendientes().map((t) => t.id)).toEqual(['task-2']);
  });
});
