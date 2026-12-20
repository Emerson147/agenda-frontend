import { DOCUMENT } from '@angular/common';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { of } from 'rxjs';
import { StageOverlayService } from '../../../../core/dialog/stage-overlay.service';
import { HistorialDia } from '../../../../core/models/agenda.model';
import { AgendaGatewayPort } from '../../../../core/ports/agenda.gateway';
import { AgendaService, formatLocalIsoDate, shiftIsoDate } from '../../../../core/services/agenda.service';
import { BitacoraPage } from './bitacora.page';

describe('BitacoraPage', () => {
  let fixture: ComponentFixture<BitacoraPage>;
  let component: BitacoraPage;
  let gatewaySpy: jasmine.SpyObj<AgendaGatewayPort>;
  let stageOverlay: StageOverlayService;
  let agendaService: AgendaService;
  let router: Router;

  const today = formatLocalIsoDate(new Date());
  const yesterday = shiftIsoDate(today, -1);

  const sampleHistory: HistorialDia[] = [
    {
      fecha: today,
      diaCerrado: true,
      itemsCompletados: 2,
      itemsTotales: 2,
      reflexiones: [
        { pregunta: '¿Qué logré hoy?', respuesta: 'Cerré el módulo de Bitácora' },
      ],
      items: [
        {
          itemId: 'e-1',
          tipo: 'ENFOQUE',
          titulo: 'Implementar heatmap semanal',
          faseDia: 'MANANA',
          horaProgramada: '09:00',
          completado: true,
        },
      ],
    },
    {
      fecha: yesterday,
      diaCerrado: false,
      itemsCompletados: 0,
      itemsTotales: 1,
      reflexiones: [],
      items: [
        {
          itemId: 'rec-1',
          tipo: 'RECORDATORIO',
          titulo: 'Revisar notas',
          faseDia: 'TARDE',
          horaProgramada: '16:00',
          completado: false,
        },
      ],
    },
  ];

  beforeEach(async () => {
    gatewaySpy = jasmine.createSpyObj<AgendaGatewayPort>('AgendaGatewayPort', [
      'getHistorial',
      'getAgendaDia',
      'listRecordatorios',
      'listRutinas',
      'getPreguntasCierre',
    ]);
    gatewaySpy.getHistorial.and.returnValue(of(sampleHistory));
    gatewaySpy.getAgendaDia.and.returnValue(
      of({ fecha: today, diaCerrado: true, items: sampleHistory[0].items ?? [], reflexiones: sampleHistory[0].reflexiones })
    );
    gatewaySpy.listRecordatorios.and.returnValue(of([]));
    gatewaySpy.listRutinas.and.returnValue(of([]));
    gatewaySpy.getPreguntasCierre.and.returnValue(of([]));

    await TestBed.configureTestingModule({
      imports: [BitacoraPage],
      providers: [
        provideRouter([]),
        { provide: AgendaGatewayPort, useValue: gatewaySpy },
      ],
    }).compileComponents();

    stageOverlay = TestBed.inject(StageOverlayService);
    spyOn(stageOverlay, 'runPeerSlide').and.callFake((_dir, update) => update());
    agendaService = TestBed.inject(AgendaService);
    router = TestBed.inject(Router);

    fixture = TestBed.createComponent(BitacoraPage);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('renders Hobonichi Bitácora header, consistency heatmap, and reflection archive', () => {
    const el = fixture.nativeElement as HTMLElement;
    expect(el.querySelector('h1')?.textContent).toContain('Bitácora');
    expect(el.textContent).toContain('Evolución mensual');
    expect(el.textContent).not.toContain('Energía por franja');
    expect(el.textContent).toContain('Mapa de consistencia');
    expect(el.textContent).toContain('Archivo de jornadas y reflexiones');
    expect(el.textContent).toContain('Cerré el módulo de Bitácora');
  });

  it('triggers directional runPeerSlide when changing period range', () => {
    (stageOverlay.runPeerSlide as jasmine.Spy).calls.reset();

    component.onRangeChange(['180']);
    expect(stageOverlay.runPeerSlide).toHaveBeenCalledWith(
      'forward',
      jasmine.any(Function),
      jasmine.anything()
    );
    expect(component.state.selectedRange()).toBe(180);

    (stageOverlay.runPeerSlide as jasmine.Spy).calls.reset();
    component.onRangeChange(['30']);
    expect(stageOverlay.runPeerSlide).toHaveBeenCalledWith(
      'backward',
      jasmine.any(Function),
      jasmine.anything()
    );
    expect(component.state.selectedRange()).toBe(30);
  });

  it('switches agenda date and navigates to /agenda when opening an archive day', () => {
    const changeDateSpy = spyOn(agendaService, 'changeDate').and.returnValue(
      of({ fecha: yesterday, diaCerrado: false, items: [], reflexiones: [] })
    );
    const navSpy = spyOn(router, 'navigate').and.resolveTo(true);

    component.onOpenInAgenda(yesterday);

    expect(changeDateSpy).toHaveBeenCalledWith(yesterday);
    expect(navSpy).toHaveBeenCalledWith(['/agenda']);
  });

  it('exports Markdown review and invokes print cleanly', () => {
    const doc = TestBed.inject(DOCUMENT);
    const win = doc.defaultView!;
    const createUrlSpy = spyOn(win.URL, 'createObjectURL').and.returnValue('blob:bitacora');
    const revokeUrlSpy = spyOn(win.URL, 'revokeObjectURL');
    const printSpy = spyOn(win, 'print');

    component.exportMarkdown();
    expect(createUrlSpy).toHaveBeenCalled();
    expect(revokeUrlSpy).toHaveBeenCalledWith('blob:bitacora');
    expect(component.snackbarOpen()).toBeTrue();
    expect(component.snackbarMessage()).toContain('Bitácora exportada');

    component.printReview();
    expect(printSpy).toHaveBeenCalled();
  });
});
