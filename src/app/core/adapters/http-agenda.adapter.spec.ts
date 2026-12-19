import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { environment } from '../../../environments/environment';
import { AgendaDia } from '../models/agenda.model';
import { AgendaGatewayPort } from '../ports/agenda.gateway';
import { HttpAgendaAdapter } from './http-agenda.adapter';

describe('HttpAgendaAdapter', () => {
  let adapter: AgendaGatewayPort;
  let httpMock: HttpTestingController;

  const recUrl = `${environment.apiUrl}/v1/recordatorios`;
  const rutUrl = `${environment.apiUrl}/v1/rutinas`;
  const planUrl = `${environment.apiUrl}/v1/planificacion`;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: AgendaGatewayPort, useClass: HttpAgendaAdapter },
      ],
    });

    adapter = TestBed.inject(AgendaGatewayPort);
    httpMock = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    httpMock.verify();
  });

  it('calls Recordatorios CRUD and complete endpoints', () => {
    adapter.createRecordatorio('Comprar café').subscribe();
    const postReq = httpMock.expectOne(recUrl);
    expect(postReq.request.method).toBe('POST');
    expect(postReq.request.body).toEqual({ titulo: 'Comprar café' });
    postReq.flush({ id: 'rec-1', titulo: 'Comprar café', completado: false });

    adapter.listRecordatorios().subscribe();
    const listReq = httpMock.expectOne(recUrl);
    expect(listReq.request.method).toBe('GET');
    listReq.flush([]);

    adapter.updateRecordatorio('rec-1', 'Comprar café de especialidad').subscribe();
    const putReq = httpMock.expectOne(`${recUrl}/rec-1`);
    expect(putReq.request.method).toBe('PUT');
    expect(putReq.request.body).toEqual({ titulo: 'Comprar café de especialidad' });
    putReq.flush({ id: 'rec-1', titulo: 'Comprar café de especialidad', completado: false });

    adapter.completeRecordatorio('rec-1').subscribe();
    const compReq = httpMock.expectOne(`${recUrl}/rec-1/completar`);
    expect(compReq.request.method).toBe('POST');
    compReq.flush({ id: 'rec-1', titulo: 'Comprar café de especialidad', completado: true });

    adapter.deleteRecordatorio('rec-1').subscribe();
    const delRecReq = httpMock.expectOne(`${recUrl}/rec-1`);
    expect(delRecReq.request.method).toBe('DELETE');
    delRecReq.flush(null, { status: 204, statusText: 'No Content' });
  });

  it('calls Rutinas endpoints including marcar-serie?fecha=YYYY-MM-DD and DELETE', () => {
    adapter.createRutina('Hacer flexiones', 2).subscribe();
    const postReq = httpMock.expectOne(rutUrl);
    expect(postReq.request.body).toEqual({ titulo: 'Hacer flexiones', seriesTotales: 2 });
    postReq.flush({ id: 'rut-1', titulo: 'Hacer flexiones', seriesTotales: 2 });

    adapter.markRutinaSeries('rut-1', '2026-12-12').subscribe();
    const markReq = httpMock.expectOne(`${rutUrl}/rut-1/marcar-serie?fecha=2026-12-12`);
    expect(markReq.request.method).toBe('POST');
    markReq.flush({ id: 'rut-1', titulo: 'Hacer flexiones', seriesTotales: 2, seriesCompletadas: 1 });

    adapter.deleteRutina('rut-1').subscribe();
    const delReq = httpMock.expectOne(`${rutUrl}/rut-1`);
    expect(delReq.request.method).toBe('DELETE');
    delReq.flush(null, { status: 204, statusText: 'No Content' });
  });

  it('calls Planificación endpoints and normalizes grouped agenda shapes cleanly', () => {
    adapter
      .planificarItem('ENFOQUE', {
        itemId: 'task-1',
        fecha: '2026-12-12',
        faseDia: 'TARDE',
        horaProgramada: '14:00',
      })
      .subscribe();
    const planReq = httpMock.expectOne(`${planUrl}/enfoque`);
    expect(planReq.request.method).toBe('POST');
    planReq.flush(null);

    let agendaResult: AgendaDia | undefined;
    adapter.getAgendaDia('2026-12-12').subscribe((res) => (agendaResult = res));
    const agendaReq = httpMock.expectOne(`${planUrl}/agenda/2026-12-12`);
    agendaReq.flush({
      fecha: '2026-12-12',
      diaCerrado: false,
      manana: [{ id: 'rec-1', tipo: 'RECORDATORIO', titulo: 'Café', horaProgramada: '09:00' }],
      tarde: [{ itemId: 'task-1', tipo: 'ENFOQUE', titulo: 'Pomodoro', horaProgramada: '14:00' }],
    });
    expect(agendaResult?.diaCerrado).toBeFalse();
    expect(agendaResult?.items.length).toBe(2);
    expect(agendaResult?.items[0].faseDia).toBe('MANANA');
    expect(agendaResult?.items[1].faseDia).toBe('TARDE');

    adapter.desplanificarItem('2026-12-12', 'RECORDATORIO', 'rec-1').subscribe();
    const unplanReq = httpMock.expectOne(`${planUrl}/agenda/2026-12-12/items/RECORDATORIO/rec-1`);
    expect(unplanReq.request.method).toBe('DELETE');
    unplanReq.flush(null, { status: 204, statusText: 'No Content' });

    let questions: string[] = [];
    adapter.getPreguntasCierre().subscribe((res) => (questions = res));
    const qReq = httpMock.expectOne(`${planUrl}/preguntas-cierre`);
    qReq.flush(['¿Qué logré hoy?', '¿Qué mejorar mañana?', '¿Qué agradecer?']);
    expect(questions.length).toBe(3);

    adapter
      .cerrarDia({
        fecha: '2026-12-12',
        reflexiones: [{ pregunta: '¿Qué logré hoy?', respuesta: 'Terminé Agenda' }],
      })
      .subscribe();
    const closeReq = httpMock.expectOne(`${planUrl}/cerrar-dia`);
    expect(closeReq.request.method).toBe('POST');
    closeReq.flush(null);

    let historialCount = 0;
    let historialClosed = false;
    adapter.getHistorial('2026-12-01', '2026-12-12').subscribe((entries) => {
      historialCount = entries.length;
      historialClosed = Boolean(entries[0]?.diaCerrado);
    });
    const histReq = httpMock.expectOne(`${planUrl}/historial?desde=2026-12-01&hasta=2026-12-12`);
    expect(histReq.request.method).toBe('GET');
    histReq.flush([
      {
        fecha: '2026-12-12',
        diaCerrado: true,
        reflexiones: [{ pregunta: '¿Qué logré hoy?', respuesta: 'Terminé Agenda' }],
      },
    ]);
    expect(historialCount).toBe(1);
    expect(historialClosed).toBeTrue();
  });

  it('maps backend AgendaItemDTO pomodorosReales and cicloEnCurso fields', () => {
    let agendaResult: AgendaDia | undefined;
    adapter.getAgendaDia('2026-12-18').subscribe((res) => (agendaResult = res));
    const req = httpMock.expectOne(`${planUrl}/agenda/2026-12-18`);
    req.flush({
      fecha: '2026-12-18',
      diaCerrado: false,
      items: [
        {
          id: 'task-42',
          titulo: 'Diseño Hexagonal',
          tipo: 'ENFOQUE',
          completado: false,
          faseDia: 'MANANA',
          horaProgramada: '09:00',
          pomodorosEstimados: 4,
          pomodorosReales: 2,
          cicloEnCurso: true,
        },
      ],
      reflexiones: [],
    });

    expect(agendaResult?.items.length).toBe(1);
    expect(agendaResult?.items[0].pomodorosCompletados).toBe(2);
    expect(agendaResult?.items[0].pomodorosEstimados).toBe(4);
    expect(agendaResult?.items[0].cicloEnCurso).toBeTrue();
  });

  it('calls PATCH /reprogramar, POST /recordatorios/{id}/reabrir, and POST /rutinas/{id}/desmarcar-serie', () => {
    adapter
      .reprogramarItem({
        tipo: 'ENFOQUE',
        itemId: 'task-1',
        fechaOrigen: '2026-12-18',
        fechaDestino: '2026-12-19',
        faseDia: 'TARDE',
        horaProgramada: '15:00',
      })
      .subscribe();
    const moveReq = httpMock.expectOne(`${planUrl}/reprogramar`);
    expect(moveReq.request.method).toBe('PATCH');
    expect(moveReq.request.body.fechaDestino).toBe('2026-12-19');
    moveReq.flush(null);

    let reopenedDone = true;
    adapter.reopenRecordatorio('rec-1').subscribe((r) => (reopenedDone = r.completado));
    const reopenReq = httpMock.expectOne(`${recUrl}/rec-1/reabrir`);
    expect(reopenReq.request.method).toBe('POST');
    reopenReq.flush({ id: 'rec-1', titulo: 'Café', completado: false });
    expect(reopenedDone).toBeFalse();

    adapter.unmarkRutinaSeries('rut-1', '2026-12-18').subscribe();
    const unmarkReq = httpMock.expectOne(`${rutUrl}/rut-1/desmarcar-serie?fecha=2026-12-18`);
    expect(unmarkReq.request.method).toBe('POST');
    unmarkReq.flush(null);
  });
});
