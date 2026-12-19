import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { environment } from '../../../environments/environment';
import { Idea } from '../models/idea.model';
import { IdeaGatewayPort } from '../ports/idea.gateway';
import { HttpIdeaAdapter } from './http-idea.adapter';

describe('HttpIdeaAdapter', () => {
  let adapter: IdeaGatewayPort;
  let httpMock: HttpTestingController;
  const baseUrl = `${environment.apiUrl}/ideas`;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: IdeaGatewayPort, useClass: HttpIdeaAdapter },
      ],
    });

    adapter = TestBed.inject(IdeaGatewayPort);
    httpMock = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    httpMock.verify();
  });

  it('calls GET /pendientes, POST /ideas, POST /{id}/convertir, PUT /{id}/procesar, and DELETE /{id}', () => {
    const idea: Idea = { id: 'idea-1', contenido: 'Configurar notificaciones', procesada: false };

    let listed: Idea[] = [];
    adapter.listPending().subscribe((items) => (listed = items));
    const listReq = httpMock.expectOne(`${baseUrl}/pendientes`);
    expect(listReq.request.method).toBe('GET');
    listReq.flush([idea]);
    expect(listed).toEqual([idea]);

    adapter.create('Investigar Web Audio').subscribe();
    const createReq = httpMock.expectOne(baseUrl);
    expect(createReq.request.method).toBe('POST');
    expect(createReq.request.body).toEqual({ contenido: 'Investigar Web Audio' });
    createReq.flush({ id: 'idea-2', contenido: 'Investigar Web Audio' });

    adapter.convert('idea-2', { tipo: 'ENFOQUE', pomodorosEstimados: 2 }).subscribe();
    const convertReq = httpMock.expectOne(`${baseUrl}/idea-2/convertir`);
    expect(convertReq.request.method).toBe('POST');
    expect(convertReq.request.body).toEqual({ tipo: 'ENFOQUE', pomodorosEstimados: 2 });
    convertReq.flush({ id: 'task-99', tipo: 'ENFOQUE', pomodorosEstimados: 2 });

    adapter.markProcessed('idea-1').subscribe();
    const processReq = httpMock.expectOne(`${baseUrl}/idea-1/procesar`);
    expect(processReq.request.method).toBe('PUT');
    processReq.flush(null, { status: 204, statusText: 'No Content' });

    adapter.delete('idea-1').subscribe();
    const deleteReq = httpMock.expectOne(`${baseUrl}/idea-1`);
    expect(deleteReq.request.method).toBe('DELETE');
    deleteReq.flush(null, { status: 204, statusText: 'No Content' });
  });

  it('normalizes backend IdeaDTO fechaCaptura and ResultadoConversion itemId', () => {
    let listed: Idea[] = [];
    adapter.listPending().subscribe((items) => (listed = items));
    const listReq = httpMock.expectOne(`${baseUrl}/pendientes`);
    listReq.flush([
      {
        id: 'idea-9',
        contenido: 'Exportar reportes',
        fechaCaptura: '2026-12-18T11:20:00',
      },
    ]);
    expect(listed[0].fechaCreacion).toBe('2026-12-18T11:20:00');

    let convertedId = '';
    let convertedItemId: string | undefined;
    adapter.convert('idea-9', { tipo: 'RECORDATORIO' }).subscribe((res) => {
      convertedId = res.id;
      convertedItemId = res.itemId;
    });
    const convertReq = httpMock.expectOne(`${baseUrl}/idea-9/convertir`);
    convertReq.flush({ tipo: 'RECORDATORIO', itemId: 'rec-77' });
    expect(convertedId).toBe('rec-77');
    expect(convertedItemId).toBe('rec-77');
  });
});
