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
      'reopenRecordatorio',
      'deleteRecordatorio',
      'listRutinas',
      'createRutina',
      'updateRutina',
      'markRutinaSeries',
      'unmarkRutinaSeries',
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

  it('clears previous closed agenda immediately when switching to a date that returns 404 or fails', () => {
    gatewaySpy.cerrarDia.and.returnValue(of(void 0));
    service
      .cerrarDia([{ pregunta: '¿Qué logré hoy?', respuesta: 'Todo listo' }], '2026-12-12')
      .subscribe();
    expect(service.diaCerrado()).toBeTrue();

    gatewaySpy.getAgendaDia.and.returnValue(throwError(() => ({ status: 404 })));
    service.changeDate('2026-12-16').subscribe();

    expect(service.selectedDate()).toBe('2026-12-16');
    expect(service.diaCerrado()).toBeFalse();
    expect(service.agenda().items).toEqual([]);
    expect(service.error()).toBeNull();
  });

  it('updates routine title, series count, and active weekdays via PUT /rutinas/{id}', () => {
    gatewaySpy.updateRutina.and.returnValue(
      of({
        id: 'rut-1',
        titulo: 'Despertar a las 5:50',
        seriesTotales: 1,
        seriesCompletadasHoy: 0,
        diasSemana: ['LUN', 'MAR', 'MIE', 'JUE', 'VIE'],
      })
    );

    service
      .updateRutina('rut-1', 'Despertar a las 5:50', 1, ['LUN', 'MAR', 'MIE', 'JUE', 'VIE'])
      .subscribe();

    expect(gatewaySpy.updateRutina).toHaveBeenCalledWith(
      'rut-1',
      'Despertar a las 5:50',
      1,
      ['LUN', 'MAR', 'MIE', 'JUE', 'VIE']
    );
    expect(service.rutinas()[0].titulo).toBe('Despertar a las 5:50');
    expect(service.rutinas()[0].seriesTotales).toBe(1);

    // 2026-12-12 is Saturday: a Mon-Fri habit moves to rutinasOtherDays()
    expect(service.rutinasForSelectedDate().length).toBe(0);
    expect(service.rutinasOtherDays().length).toBe(1);

    // 2026-12-14 is Monday: the Mon-Fri habit becomes active again
    gatewaySpy.getAgendaDia.and.returnValue(of({ ...emptyAgenda, fecha: '2026-12-14' }));
    gatewaySpy.listRutinas.and.returnValue(
      of([
        {
          id: 'rut-1',
          titulo: 'Despertar a las 5:50',
          seriesTotales: 1,
          seriesCompletadasHoy: 0,
          diasSemana: ['LUN', 'MAR', 'MIE', 'JUE', 'VIE'],
        },
      ])
    );
    service.changeDate('2026-12-14').subscribe();
    expect(service.rutinasForSelectedDate().length).toBe(1);
    expect(service.rutinasOtherDays().length).toBe(0);
  });

  it('copies scheduled blocks from the previous planned day filtering out routines that do not apply on target weekday', () => {
    // 2026-12-12 is Saturday; seedRoutine has default all 7 days, while monFriRoutine is Mon-Fri only
    gatewaySpy.listRutinas.and.returnValue(
      of([
        seedRoutine,
        {
          id: 'rut-lv',
          titulo: 'Calistenia L-V',
          seriesTotales: 3,
          seriesCompletadasHoy: 0,
          diasSemana: ['LUN', 'MAR', 'MIE', 'JUE', 'VIE'],
        },
      ])
    );
    service.loadAll('2026-12-12').subscribe();

    gatewaySpy.getHistorial.and.returnValue(
      of([
        {
          fecha: '2026-12-11',
          diaCerrado: true,
          itemsCompletados: 1,
          itemsTotales: 3,
          reflexiones: [],
          items: [
            {
              itemId: 'task-1',
              tipo: 'ENFOQUE',
              titulo: 'Código puro',
              faseDia: 'TARDE',
              horaProgramada: '15:15',
              completado: false,
            },
            {
              itemId: 'rut-lv',
              tipo: 'RUTINA',
              titulo: 'Calistenia L-V',
              faseDia: 'TARDE',
              horaProgramada: '16:45',
              completado: false,
            },
            {
              itemId: 'rec-old',
              tipo: 'RECORDATORIO',
              titulo: 'Pagado ayer',
              faseDia: 'MANANA',
              horaProgramada: '09:00',
              completado: true,
            },
          ],
        },
      ])
    );
    gatewaySpy.planificarItem.and.returnValue(of(void 0));
    gatewaySpy.getAgendaDia.and.returnValue(
      of({
        fecha: '2026-12-12',
        diaCerrado: false,
        items: [
          {
            itemId: 'task-1',
            tipo: 'ENFOQUE',
            titulo: 'Código puro',
            faseDia: 'TARDE',
            horaProgramada: '15:15',
            completado: false,
          },
        ],
        reflexiones: [],
      })
    );

    let copied = 0;
    service.copyScheduleFromPreviousDay('2026-12-12').subscribe((count) => (copied = count));

    expect(gatewaySpy.planificarItem).toHaveBeenCalledTimes(1);
    expect(gatewaySpy.planificarItem).toHaveBeenCalledWith('ENFOQUE', {
      itemId: 'task-1',
      fecha: '2026-12-12',
      faseDia: 'TARDE',
      horaProgramada: '15:15',
    });
    expect(copied).toBe(1);
  });

  it('surfaces Spring Boot GlobalExceptionHandler { error } domain messages verbatim', () => {
    gatewaySpy.planificarItem.and.returnValue(
      throwError(() => ({
        status: 400,
        error: {
          error: 'Regla Anti-Burnout: Solo puedes tener 2 tareas de enfoque por día.',
        },
      }))
    );

    service.planificarItem('ENFOQUE', 'task-3', 'TARDE', '15:00', '2026-12-12').subscribe({
      error: () => {},
    });

    expect(service.error()).toBe(
      'Regla Anti-Burnout: Solo puedes tener 2 tareas de enfoque por día.'
    );
  });

  it('updates and deletes reminders optimistically while syncing scheduled agenda items', () => {
    gatewaySpy.getAgendaDia.and.returnValue(
      of({
        fecha: '2026-12-12',
        diaCerrado: false,
        items: [
          {
            itemId: 'rec-1',
            tipo: 'RECORDATORIO',
            titulo: 'Comprar café',
            faseDia: 'MANANA',
            horaProgramada: '09:00',
            completado: false,
          },
        ],
        reflexiones: [],
      })
    );
    service.loadAll('2026-12-12').subscribe();

    gatewaySpy.updateRecordatorio.and.returnValue(
      of({ id: 'rec-1', titulo: 'Comprar café en grano', completado: false })
    );
    service.updateRecordatorio('rec-1', '  Comprar café en grano  ').subscribe();
    expect(gatewaySpy.updateRecordatorio).toHaveBeenCalledWith('rec-1', 'Comprar café en grano');
    expect(service.recordatorios()[0].titulo).toBe('Comprar café en grano');
    expect(service.agenda().items[0].titulo).toBe('Comprar café en grano');

    gatewaySpy.deleteRecordatorio.and.returnValue(of(void 0));
    service.deleteRecordatorio('rec-1').subscribe();
    expect(gatewaySpy.deleteRecordatorio).toHaveBeenCalledWith('rec-1');
    expect(service.recordatorios().length).toBe(0);
    expect(service.agenda().items.length).toBe(0);
  });

  it('reopens a completed reminder and unmarks a routine series optimistically', () => {
    gatewaySpy.completeRecordatorio.and.returnValue(of({ ...seedReminder, completado: true }));
    service.completeRecordatorio('rec-1').subscribe();
    expect(service.pendingRecordatorios().length).toBe(0);

    gatewaySpy.reopenRecordatorio.and.returnValue(of({ ...seedReminder, completado: false }));
    service.reopenRecordatorio('rec-1').subscribe();
    expect(service.pendingRecordatorios().length).toBe(1);

    gatewaySpy.markRutinaSeries.and.returnValue(of(void 0));
    service.markRutinaSeries('rut-1', '2026-12-12').subscribe();
    expect(service.rutinas()[0].seriesCompletadasHoy).toBe(1);

    gatewaySpy.unmarkRutinaSeries.and.returnValue(of(void 0));
    service.unmarkRutinaSeries('rut-1', '2026-12-12').subscribe();
    expect(service.rutinas()[0].seriesCompletadasHoy).toBe(0);
  });
});
