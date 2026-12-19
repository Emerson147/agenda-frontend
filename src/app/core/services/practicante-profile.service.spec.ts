import { TestBed } from '@angular/core/testing';
import { of, throwError } from 'rxjs';
import { PracticanteGatewayPort } from '../ports/practicante.gateway';
import { PracticanteProfileService } from './practicante-profile.service';

describe('PracticanteProfileService', () => {
  let service: PracticanteProfileService;
  let gatewaySpy: jasmine.SpyObj<PracticanteGatewayPort>;

  beforeEach(() => {
    window.localStorage.removeItem('santuario:practicante-profile');
    gatewaySpy = jasmine.createSpyObj<PracticanteGatewayPort>('PracticanteGatewayPort', [
      'getProfile',
      'updateProfile',
    ]);

    TestBed.configureTestingModule({
      providers: [{ provide: PracticanteGatewayPort, useValue: gatewaySpy }],
    });

    service = TestBed.inject(PracticanteProfileService);
  });

  afterEach(() => {
    window.localStorage.removeItem('santuario:practicante-profile');
  });

  it('loads profile, derives firstName and zonaHoraria, and persists to localStorage', () => {
    gatewaySpy.getProfile.and.returnValue(
      of({
        id: 'p-1',
        nombre: 'Emerson Dev',
        email: 'emerson@test.com',
        zonaHoraria: 'America/Lima',
      })
    );

    service.loadProfile().subscribe();

    expect(service.displayName()).toBe('Emerson Dev');
    expect(service.firstName()).toBe('Emerson');
    expect(service.zonaHoraria()).toBe('America/Lima');

    TestBed.resetTestingModule();
    TestBed.configureTestingModule({
      providers: [{ provide: PracticanteGatewayPort, useValue: gatewaySpy }],
    });
    const restored = TestBed.inject(PracticanteProfileService);
    expect(restored.firstName()).toBe('Emerson');
    expect(restored.zonaHoraria()).toBe('America/Lima');
  });

  it('updates profile and surfaces backend validation errors (e.g. invalid timezone 400)', () => {
    gatewaySpy.updateProfile.and.returnValue(
      of({
        id: 'p-1',
        nombre: 'Emerson Senior',
        email: 'emerson@test.com',
        zonaHoraria: 'America/Lima',
      })
    );

    service.updateProfile({ nombre: 'Emerson Senior', zonaHoraria: 'America/Lima' }).subscribe();
    expect(service.displayName()).toBe('Emerson Senior');

    gatewaySpy.updateProfile.and.returnValue(
      throwError(() => ({ status: 400, error: { message: 'Zona horaria inválida' } }))
    );

    let failed = false;
    service.updateProfile({ zonaHoraria: 'America/Peru/Lima' }).subscribe({
      error: () => {
        failed = true;
      },
    });

    expect(failed).toBeTrue();
    expect(service.error()).toBe('Zona horaria inválida');

    service.clearProfile();
    expect(service.profile()).toBeNull();
    expect(service.firstName()).toBe('');
  });

  it('hydrates profile via setProfile() and avoids redundant GET /me on ensureLoaded()', () => {
    service.setProfile({
      id: 'p-login',
      nombre: 'Emerson Login',
      email: 'emerson@test.com',
      zonaHoraria: 'America/Lima',
    });

    let resolvedName = '';
    service.ensureLoaded().subscribe((p) => (resolvedName = p.nombre));

    expect(resolvedName).toBe('Emerson Login');
    expect(gatewaySpy.getProfile).not.toHaveBeenCalled();

    service.clearProfile();
    gatewaySpy.getProfile.and.returnValue(
      of({
        id: 'p-login',
        nombre: 'Emerson Refreshed',
        email: 'emerson@test.com',
        zonaHoraria: 'America/Lima',
      })
    );
    service.ensureLoaded().subscribe((p) => (resolvedName = p.nombre));
    expect(gatewaySpy.getProfile).toHaveBeenCalledTimes(1);
    expect(resolvedName).toBe('Emerson Refreshed');
  });
});
