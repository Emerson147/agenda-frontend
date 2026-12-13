import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { environment } from '../../../environments/environment';
import { CicloActivoResponse, TareaEnfoque } from '../models/tarea-enfoque.model';
import { FocusGatewayPort } from '../ports/focus.gateway';
import { HttpFocusAdapter } from './http-focus.adapter';

describe('HttpFocusAdapter', () => {
  let adapter: FocusGatewayPort;
  let httpMock: HttpTestingController;
  const baseUrl = `${environment.apiUrl}/v1/tareas-enfoque`;

  beforeEach(() => {
    window.localStorage.removeItem('active_focus_task');

    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: FocusGatewayPort, useClass: HttpFocusAdapter },
      ],
    });

    adapter = TestBed.inject(FocusGatewayPort);
    httpMock = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    httpMock.verify();
    window.localStorage.removeItem('active_focus_task');
  });

  it('lists tasks and creates a task sending only titulo and pomodorosEstimados', () => {
    const task: TareaEnfoque = {
      id: 't-1',
      titulo: 'Implementar módulo Pomodoro',
      pomodorosEstimados: 2,
      pomodorosCompletados: 0,
      completada: false,
    };

    let listed: TareaEnfoque[] = [];
    adapter.listTasks().subscribe((res) => (listed = res));
    const listReq = httpMock.expectOne(baseUrl);
    expect(listReq.request.method).toBe('GET');
    listReq.flush([task]);
    expect(listed).toEqual([task]);

    let created: TareaEnfoque | undefined;
    adapter
      .createTask({ practicanteId: 'ignored-jwt-derived', titulo: task.titulo, pomodorosEstimados: 2 })
      .subscribe((res) => (created = res));
    const createReq = httpMock.expectOne(baseUrl);
    expect(createReq.request.method).toBe('POST');
    expect(createReq.request.body).toEqual({
      titulo: 'Implementar módulo Pomodoro',
      pomodorosEstimados: 2,
    });
    createReq.flush(task);
    expect(created).toEqual(task);
  });

  it('maps GET /ciclo-activo 200 OK to CicloActivoResponse and 204 No Content to null', () => {
    const activePayload: CicloActivoResponse = {
      tareaId: 't-1',
      tipo: 'ENFOQUE',
      duracionMinutos: 25,
      segundosRestantes: 1120,
    };

    let activeResult: CicloActivoResponse | null | undefined;
    adapter.getActiveCycle().subscribe((res) => (activeResult = res));
    const req200 = httpMock.expectOne(`${baseUrl}/ciclo-activo`);
    expect(req200.request.method).toBe('GET');
    req200.flush(activePayload, { status: 200, statusText: 'OK' });
    expect(activeResult).toEqual(activePayload);

    let emptyResult: CicloActivoResponse | null | undefined = activePayload;
    adapter.getActiveCycle().subscribe((res) => (emptyResult = res));
    const req204 = httpMock.expectOne(`${baseUrl}/ciclo-activo`);
    req204.flush(null, { status: 204, statusText: 'No Content' });
    expect(emptyResult).toBeNull();
  });

  it('calls PUT update, DELETE, start, complete, interrupt cycle, and complete task endpoints', () => {
    adapter.updateTask('t-1', { titulo: 'Pomodoro v2', pomodorosEstimados: 3 }).subscribe();
    const putReq = httpMock.expectOne(`${baseUrl}/t-1`);
    expect(putReq.request.method).toBe('PUT');
    expect(putReq.request.body).toEqual({ titulo: 'Pomodoro v2', pomodorosEstimados: 3 });
    putReq.flush({ id: 't-1', titulo: 'Pomodoro v2', pomodorosEstimados: 3 });

    adapter.startCycle('t-1', { duracionMinutos: 25, tipo: 'ENFOQUE' }).subscribe();
    const startReq = httpMock.expectOne(`${baseUrl}/t-1/iniciar-ciclo`);
    expect(startReq.request.method).toBe('POST');
    expect(startReq.request.body).toEqual({ duracionMinutos: 25, tipo: 'ENFOQUE' });
    startReq.flush(null);

    adapter.interruptCycle('t-1').subscribe();
    const interruptReq = httpMock.expectOne(`${baseUrl}/t-1/interrumpir-ciclo`);
    expect(interruptReq.request.method).toBe('POST');
    interruptReq.flush(null);

    adapter.completeCycle('t-1').subscribe();
    const completeCycleReq = httpMock.expectOne(`${baseUrl}/t-1/completar-ciclo`);
    expect(completeCycleReq.request.method).toBe('POST');
    completeCycleReq.flush(null);

    adapter.completeTask('t-1').subscribe();
    const completeTaskReq = httpMock.expectOne(`${baseUrl}/t-1/completar`);
    expect(completeTaskReq.request.method).toBe('POST');
    completeTaskReq.flush({ id: 't-1', titulo: 'Pomodoro v2', pomodorosEstimados: 3, completada: true });

    adapter.deleteTask('t-1').subscribe();
    const deleteReq = httpMock.expectOne(`${baseUrl}/t-1`);
    expect(deleteReq.request.method).toBe('DELETE');
    deleteReq.flush(null, { status: 204, statusText: 'No Content' });
  });

  it('normalizes backend completado boolean field into canonical completada property', () => {
    let listed: TareaEnfoque[] = [];
    adapter.listTasks().subscribe((res) => (listed = res));
    const listReq = httpMock.expectOne(baseUrl);
    listReq.flush([
      {
        id: 't-pg',
        titulo: 'Crear software',
        pomodorosEstimados: 2,
        pomodorosCompletados: 2,
        completado: true,
      },
    ]);

    expect(listed.length).toBe(1);
    expect(listed[0].completada).toBeTrue();
  });
});
