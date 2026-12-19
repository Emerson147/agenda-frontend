import { TestBed } from '@angular/core/testing';
import { of, throwError } from 'rxjs';
import { Idea } from '../models/idea.model';
import { IdeaGatewayPort } from '../ports/idea.gateway';
import { IdeaInboxService } from './idea-inbox.service';

describe('IdeaInboxService', () => {
  let service: IdeaInboxService;
  let gatewaySpy: jasmine.SpyObj<IdeaGatewayPort>;

  const seedIdea: Idea = {
    id: 'idea-1',
    contenido: 'Armar interceptor de silent refresh',
    procesada: false,
  };

  beforeEach(() => {
    gatewaySpy = jasmine.createSpyObj<IdeaGatewayPort>('IdeaGatewayPort', [
      'listPending',
      'create',
      'convert',
      'markProcessed',
      'delete',
    ]);
    gatewaySpy.listPending.and.returnValue(of([seedIdea]));

    TestBed.configureTestingModule({
      providers: [IdeaInboxService, { provide: IdeaGatewayPort, useValue: gatewaySpy }],
    });

    service = TestBed.inject(IdeaInboxService);
  });

  it('loads pending ideas and replaces optimistic idea with server record on capture', () => {
    service.loadPending().subscribe();
    expect(service.ideas()).toEqual([seedIdea]);

    const serverSaved: Idea = { id: 'idea-2', contenido: 'Revisar contraste OKLCH', procesada: false };
    gatewaySpy.create.and.returnValue(of(serverSaved));

    service.captureIdea('  Revisar contraste OKLCH  ').subscribe();

    expect(gatewaySpy.create).toHaveBeenCalledWith('Revisar contraste OKLCH');
    expect(service.ideas()[0]).toEqual(serverSaved);
    expect(service.ideas().length).toBe(2);
  });

  it('rolls back optimistic capture when IdeaGatewayPort.create fails', () => {
    service.loadPending().subscribe();
    gatewaySpy.create.and.returnValue(throwError(() => ({ error: { message: 'Error de red' } })));

    service.captureIdea('Idea fallida').subscribe({ error: () => {} });

    expect(service.ideas()).toEqual([seedIdea]);
    expect(service.error()).toBe('Error de red');
  });

  it('converts an idea to ENFOQUE and removes it from pending list', () => {
    service.loadPending().subscribe();
    gatewaySpy.convert.and.returnValue(
      of({ id: 'task-new', tipo: 'ENFOQUE', pomodorosEstimados: 3 })
    );

    service.convertToFocusTask(seedIdea.id, 3).subscribe();

    expect(gatewaySpy.convert).toHaveBeenCalledWith('idea-1', {
      tipo: 'ENFOQUE',
      pomodorosEstimados: 3,
    });
    expect(service.ideas()).toEqual([]);
  });

  it('rolls back dismissIdea if markProcessed fails', () => {
    service.loadPending().subscribe();
    gatewaySpy.markProcessed.and.returnValue(throwError(() => new Error('500')));

    service.dismissIdea(seedIdea.id).subscribe({ error: () => {} });

    expect(service.ideas()).toEqual([seedIdea]);
    expect(service.error()).toBe('No se pudo descartar el pensamiento.');
  });

  it('supports converting ideas into RECORDATORIO or RUTINA and permanent deletion', () => {
    service.loadPending().subscribe();
    gatewaySpy.convert.and.returnValue(of({ id: 'rec-10', itemId: 'rec-10', tipo: 'RECORDATORIO' }));

    service.convertIdea(seedIdea.id, { tipo: 'RECORDATORIO' }).subscribe();
    expect(gatewaySpy.convert).toHaveBeenCalledWith('idea-1', { tipo: 'RECORDATORIO' });
    expect(service.ideas()).toEqual([]);

    gatewaySpy.listPending.and.returnValue(of([seedIdea]));
    service.loadPending().subscribe();
    gatewaySpy.delete.and.returnValue(of(void 0));

    service.deleteIdea(seedIdea.id).subscribe();
    expect(gatewaySpy.delete).toHaveBeenCalledWith('idea-1');
    expect(service.ideas()).toEqual([]);
  });
});
