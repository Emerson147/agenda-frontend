import { TestBed } from '@angular/core/testing';
import { of, throwError } from 'rxjs';
import { AgendaDia, Recordatorio, RutinaDiaria } from '../models/agenda.model';
import { AgendaGatewayPort } from '../ports/agenda.gateway';
import { AgendaService } from './agenda.service';

describe('AgendaService', () => {
  let service: AgendaService;
  let gatewaySpy: jasmine.SpyObj<AgendaGatewayPort>;

  const seedReminder: Recordatorio = {
    id: 'rec-1',
    titulo: 'Comprar café',
    completado: false,
  };

  const seedRoutine: RutinaDiaria = {
    id: 'rut-1',
    titulo: 'Flexiones',
    seriesTotales: 2,
    seriesCompletadasHoy: 0,
  };

  const emptyAgenda: AgendaDia = {
    fecha: '2026-12-12',
    diaCerrado: false,
    items: [],
    reflexiones: [],
  };

  beforeEach(() => {
    gatewaySpy = jasmine.createSpyObj<AgendaGatewayPort>('AgendaGatewayPort', [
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

    gatewaySpy.getAgendaDia.and.returnValue(of(emptyAgenda));
    gatewaySpy.listRecordatorios.and.returnValue(of([seedReminder]));
    gatewaySpy.listRutinas.and.returnValue(of([seedRoutine]));

    TestBed.configureTestingModule({
      providers: [AgendaService, { provide: AgendaGatewayPort, useValue: gatewaySpy }],
    });

    service = TestBed.inject(AgendaService);
    service.loadAll('2026-12-12').subscribe();
  });

  it('tracks per-day routine series independently and surfaces 409 when daily limit is reached', () => {
    gatewaySpy.markRutinaSeries.and.returnValue(of(void 0));

    service.markRutinaSeries('rut-1', '2026-12-12').subscribe();
    expect(service.rutinas()[0].seriesCompletadasHoy).toBe(1);

    // Switching date shows independent 0/2 progress for tomorrow
    gatewaySpy.getAgendaDia.and.returnValue(of({ ...emptyAgenda, fecha: '2026-12-13' }));
    service.changeDate('2026-12-13').subscribe();
    expect(service.rutinas()[0].seriesCompletadasHoy).toBe(0);

    // Back to today, 409 rolls back optimistic increment
    gatewaySpy.getAgendaDia.and.returnValue(of(emptyAgenda));
    service.changeDate('2026-12-12').subscribe();
    gatewaySpy.markRutinaSeries.and.returnValue(throwError(() => ({ status: 409 })));
    service.markRutinaSeries('rut-1', '2026-12-12').subscribe({ error: () => {} });

    expect(service.rutinas()[0].seriesCompletadasHoy).toBe(1);
    expect(service.error()).toContain('Ya completaste todas las series');
  });

  it('completes a reminder and rolls back with clear message on 409 conflict', () => {
    gatewaySpy.completeRecordatorio.and.returnValue(of({ ...seedReminder, completado: true }));
    service.completeRecordatorio('rec-1').subscribe();
    expect(service.pendingRecordatorios().length).toBe(0);

    gatewaySpy.completeRecordatorio.and.returnValue(throwError(() => ({ status: 409 })));
    service.completeRecordatorio('rec-1').subscribe({ error: () => {} });
    expect(service.error()).toContain('ya estaba completado');
  });

  it('closes the day and surfaces 409 message when attempting to plan on a closed day', () => {
    gatewaySpy.cerrarDia.and.returnValue(of(void 0));
    service
      .cerrarDia([{ pregunta: '¿Qué logré hoy?', respuesta: 'Construí Agenda' }], '2026-12-12')
      .subscribe();
    expect(service.diaCerrado()).toBeTrue();

    gatewaySpy.planificarItem.and.returnValue(throwError(() => ({ status: 409 })));
    service.planificarItem('RECORDATORIO', 'rec-1', 'NOCHE', '21:00', '2026-12-12').subscribe({
      error: () => {},
    });
    expect(service.error()).toContain('ya está cerrado');
  });
});
