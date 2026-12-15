import { TestBed } from '@angular/core/testing';
import { of } from 'rxjs';
import { AgendaDia } from '../models/agenda.model';
import { AgendaGatewayPort } from '../ports/agenda.gateway';
import { AgendaAlarmService } from './agenda-alarm.service';
import { AgendaService, formatLocalIsoDate } from './agenda.service';

describe('AgendaAlarmService', () => {
  let alarmService: AgendaAlarmService;
  let agendaService: AgendaService;
  let gatewaySpy: jasmine.SpyObj<AgendaGatewayPort>;

  beforeEach(() => {
    sessionStorage.clear();
    localStorage.removeItem('santuario:layout-prefs');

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

    const today = formatLocalIsoDate(new Date());
    const todayAgenda: AgendaDia = {
      fecha: today,
      diaCerrado: false,
      items: [
        {
          itemId: 'focus-1',
          tipo: 'ENFOQUE',
          titulo: 'Inglés 40m',
          faseDia: 'TARDE',
          horaProgramada: '14:30',
          completado: false,
        },
        {
          itemId: 'rec-done',
          tipo: 'RECORDATORIO',
          titulo: 'Ya hecho',
          faseDia: 'TARDE',
          horaProgramada: '14:30',
          completado: true,
        },
      ],
      reflexiones: [],
    };
    gatewaySpy.getAgendaDia.and.returnValue(of(todayAgenda));

    TestBed.configureTestingModule({
      providers: [
        AgendaService,
        AgendaAlarmService,
        { provide: AgendaGatewayPort, useValue: gatewaySpy },
      ],
    });

    agendaService = TestBed.inject(AgendaService);
    alarmService = TestBed.inject(AgendaAlarmService);
    agendaService.loadTodayAgenda().subscribe();
  });

  afterEach(() => {
    alarmService.stop();
    sessionStorage.clear();
    localStorage.removeItem('santuario:layout-prefs');
  });

  it('triggers activeAlarm once at the exact matching local HH:mm and ignores completed items', () => {
    const today = new Date();
    const at1429 = new Date(today.getFullYear(), today.getMonth(), today.getDate(), 14, 29);
    const at1430 = new Date(today.getFullYear(), today.getMonth(), today.getDate(), 14, 30);

    expect(alarmService.checkNow(at1429)).toBeNull();
    expect(alarmService.activeAlarm()).toBeNull();

    const triggered = alarmService.checkNow(at1430);
    expect(triggered?.itemId).toBe('focus-1');
    expect(alarmService.activeAlarm()?.titulo).toBe('Inglés 40m');

    // Deduplicated on subsequent ticks in the same minute
    expect(alarmService.checkNow(at1430)).toBeNull();

    alarmService.dismissAlarm();
    expect(alarmService.activeAlarm()).toBeNull();
  });
});
