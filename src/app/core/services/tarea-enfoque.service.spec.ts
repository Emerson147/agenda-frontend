import { TestBed } from '@angular/core/testing';
import { of, throwError } from 'rxjs';
import { TareaEnfoque } from '../models/tarea-enfoque.model';
import { FocusGatewayPort } from '../ports/focus.gateway';
import { TareaEnfoqueService } from './tarea-enfoque.service';

describe('TareaEnfoqueService (Port + Optimistic Rollback)', () => {
  let service: TareaEnfoqueService;
  let cachedTask: TareaEnfoque | null;
  let gatewaySpy: jasmine.SpyObj<FocusGatewayPort>;

  const initialTask: TareaEnfoque = {
    id: 'task-initial',
    practicanteId: 'user-1',
    titulo: 'Leer documentación M3',
    pomodorosEstimados: 2,
    pomodorosCompletados: 1,
    completada: false
  };

  beforeEach(() => {
    cachedTask = initialTask;
    gatewaySpy = jasmine.createSpyObj<FocusGatewayPort>('FocusGatewayPort', [
      'loadCachedTask',
      'saveCachedTask',
      'createTask',
      'startCycle',
      'completeCycle'
    ]);
    gatewaySpy.loadCachedTask.and.callFake(() => cachedTask);
    gatewaySpy.saveCachedTask.and.callFake((task) => {
      cachedTask = task;
    });

    TestBed.configureTestingModule({
      providers: [
        TareaEnfoqueService,
        { provide: FocusGatewayPort, useValue: gatewaySpy }
      ]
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
      completada: false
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
      error: () => {}
    });

    expect(service.tareaActiva()).toEqual(initialTask);
    expect(cachedTask).toEqual(initialTask);
    expect(service.isLoading()).toBeFalse();
    expect(service.error()).toContain('HTTP 503');
  });

  it('rolls back completed cycle counter if FocusGatewayPort.completeCycle fails', () => {
    gatewaySpy.completeCycle.and.returnValue(throwError(() => new Error('Timeout')));

    service.completarCiclo(initialTask.id).subscribe({
      error: () => {}
    });

    expect(service.tareaActiva()?.pomodorosCompletados).toBe(1);
    expect(service.error()).toContain('Timeout');
  });
});
