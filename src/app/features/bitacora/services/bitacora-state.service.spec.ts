import { TestBed } from '@angular/core/testing';
import { of, Subject } from 'rxjs';
import { HistorialDia } from '../../../core/models/agenda.model';
import { AgendaGatewayPort } from '../../../core/ports/agenda.gateway';
import { formatLocalIsoDate, shiftIsoDate } from '../../../core/services/agenda.service';
import {
  BitacoraStateService,
  buildBitacoraMarkdownReport,
} from './bitacora-state.service';

describe('BitacoraStateService', () => {
  let service: BitacoraStateService;
  let gatewaySpy: jasmine.SpyObj<AgendaGatewayPort>;

  const today = formatLocalIsoDate(new Date());
  const yesterday = shiftIsoDate(today, -1);
  const twoDaysAgo = shiftIsoDate(today, -2);
  const fiveDaysAgo = shiftIsoDate(today, -5);
  const prevMonthDay = shiftIsoDate(today, -35);

  const sampleHistory: HistorialDia[] = [
    {
      fecha: today,
      diaCerrado: true,
      itemsCompletados: 2,
      itemsTotales: 2,
      reflexiones: [
        { pregunta: '¿Qué logré hoy?', respuesta: 'Terminé la arquitectura de Bitácora' },
      ],
      items: [
        {
          itemId: 'e-1',
          tipo: 'ENFOQUE',
          titulo: 'Diseñar mapa de consistencia',
          faseDia: 'MANANA',
          horaProgramada: '09:30',
          completado: true,
        },
        {
          itemId: 'r-1',
          tipo: 'RUTINA',
          titulo: 'Beber agua',
          faseDia: 'TARDE',
          horaProgramada: '15:00',
          completado: true,
        },
      ],
    },
    {
      fecha: yesterday,
      diaCerrado: true,
      itemsCompletados: 1,
      itemsTotales: 2,
      reflexiones: [
        { pregunta: '¿Qué puedo mejorar?', respuesta: 'Dormir antes de medianoche' },
      ],
      items: [
        {
          itemId: 'e-2',
          tipo: 'ENFOQUE',
          titulo: 'Refactorizar transiciones',
          faseDia: 'MANANA',
          horaProgramada: '10:00',
          completado: true,
        },
        {
          itemId: 'rec-1',
          tipo: 'RECORDATORIO',
          titulo: 'Enviar minuta',
          faseDia: 'NOCHE',
          horaProgramada: '20:00',
          completado: false,
        },
      ],
    },
    {
      fecha: twoDaysAgo,
      diaCerrado: false,
      itemsCompletados: 1,
      itemsTotales: 1,
      reflexiones: [],
      items: [
        {
          itemId: 'r-2',
          tipo: 'RUTINA',
          titulo: 'Lectura nocturna',
          faseDia: 'NOCHE',
          horaProgramada: '21:30',
          completado: true,
        },
      ],
    },
    {
      fecha: fiveDaysAgo,
      diaCerrado: true,
      itemsCompletados: 1,
      itemsTotales: 1,
      reflexiones: [
        { pregunta: '¿Qué agradezco?', respuesta: 'Avance constante en el proyecto' },
      ],
      items: [
        {
          itemId: 'e-3',
          tipo: 'ENFOQUE',
          titulo: 'Auditoría de accesibilidad',
          faseDia: 'TARDE',
          horaProgramada: '14:00',
          completado: true,
        },
      ],
    },
    {
      fecha: prevMonthDay,
      diaCerrado: false,
      itemsCompletados: 1,
      itemsTotales: 2,
      reflexiones: [],
      items: [
        {
          itemId: 'e-4',
          tipo: 'ENFOQUE',
          titulo: 'Planificación mensual',
          faseDia: 'MANANA',
          horaProgramada: '09:00',
          completado: true,
        },
      ],
    },
  ];

  beforeEach(() => {
    gatewaySpy = jasmine.createSpyObj<AgendaGatewayPort>('AgendaGatewayPort', [
      'getHistorial',
      'getAgendaDia',
      'listRecordatorios',
      'listRutinas',
      'getPreguntasCierre',
    ]);
    gatewaySpy.getHistorial.and.returnValue(of(sampleHistory));

    TestBed.configureTestingModule({
      providers: [
        BitacoraStateService,
        { provide: AgendaGatewayPort, useValue: gatewaySpy },
      ],
    });

    service = TestBed.inject(BitacoraStateService);
  });

  it('computes streaks, summary KPIs, type breakdown, monthly evolution, and Monday-aligned heatmap columns', () => {
    service.loadRange(90).subscribe();

    const summary = service.periodSummary();
    expect(summary.rangeDays).toBe(90);
    expect(summary.closedDays).toBe(3);
    expect(summary.activeDays).toBe(5);
    expect(summary.currentStreakDays).toBe(3);
    expect(summary.bestStreakDays).toBe(3);
    expect(summary.totalBlocksCompleted).toBe(6);
    expect(summary.totalBlocksScheduled).toBe(8);
    expect(summary.reflectionsDaysCount).toBe(3);
    expect(summary.totalReflectionsCount).toBe(3);
    expect(summary.monthlyTrendLabel).toContain('frente a');

    const focusType = service.typeBreakdown().find((t) => t.tipo === 'ENFOQUE');
    expect(focusType?.completed).toBe(4);
    expect(focusType?.total).toBe(4);
    expect(focusType?.percent).toBe(100);

    const months = service.monthlyEvolution();
    expect(months.length).toBeGreaterThanOrEqual(3);
    expect(months.some((m) => m.isPeak)).toBeTrue();

    const weeks = service.heatmapWeeks();
    expect(weeks.length).toBeGreaterThanOrEqual(13);
    expect(weeks.every((w) => w.days.length === 7)).toBeTrue();
    expect(weeks[0].monthLabel).toBeTruthy();
  });

  it('avoids loading spinner flash when switching to a narrower range already covered by SWR cache', () => {
    service.loadRange(90).subscribe();
    expect(service.isLoading()).toBeFalse();

    const pending$ = new Subject<HistorialDia[]>();
    gatewaySpy.getHistorial.and.returnValue(pending$.asObservable());

    service.loadRange(30).subscribe();
    expect(service.selectedRange()).toBe(30);
    expect(service.isLoading()).toBeFalse();
    expect(service.archiveDays().length).toBe(4);

    pending$.next(sampleHistory);
    pending$.complete();
  });

  it('filters archive by mode, accent-insensitive search query, and selected heatmap date', () => {
    service.loadRange(90).subscribe();

    service.setFilterMode('reflections');
    expect(service.filteredArchiveDays().length).toBe(3);

    service.setFilterMode('incomplete');
    expect(service.filteredArchiveDays().map((d) => d.fecha)).toEqual([yesterday, prevMonthDay]);

    service.setFilterMode('all');
    service.setSearchQuery('bitacora');
    expect(service.filteredArchiveDays().map((d) => d.fecha)).toEqual([today]);

    service.setSearchQuery('');
    service.selectDate(twoDaysAgo);
    expect(service.filteredArchiveDays().map((d) => d.fecha)).toEqual([twoDaysAgo]);

    service.selectDate(twoDaysAgo);
    expect(service.selectedDateIso()).toBeNull();
    expect(service.filteredArchiveDays().length).toBe(5);
  });

  it('generates a well-structured Hobonichi Markdown report', () => {
    service.loadRange(90).subscribe();

    const markdown = buildBitacoraMarkdownReport(
      service.periodSummary(),
      service.typeBreakdown(),
      service.monthlyEvolution(),
      service.filteredArchiveDays(),
      '24h',
      'Emerson'
    );

    expect(markdown).toContain('# Bitácora de Enfoque — Emerson');
    expect(markdown).toContain('## Evolución mensual');
    expect(markdown).toContain('**Mejor racha del periodo:** 3 días');
    expect(markdown).toContain('Terminé la arquitectura de Bitácora');
    expect(markdown).toContain('- [x] 09:30 · Diseñar mapa de consistencia');
    expect(markdown).toContain('- [ ] 20:00 · Enviar minuta');
  });
});
