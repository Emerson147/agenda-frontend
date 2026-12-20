import { ComponentFixture, TestBed } from '@angular/core/testing';
import { By } from '@angular/platform-browser';
import { provideRouter } from '@angular/router';
import { of, throwError } from 'rxjs';
import { AdaptiveLayoutService } from '../core/layout/adaptive-layout.service';
import { AuthGatewayPort } from '../core/ports/auth.gateway';
import { FocusGatewayPort } from '../core/ports/focus.gateway';
import { PracticanteGatewayPort } from '../core/ports/practicante.gateway';
import { LayoutService } from '../core/services/layout.service';
import { PracticanteProfileService } from '../core/services/practicante-profile.service';
import { SettingsCenterDialogComponent } from './components/settings-center-dialog/settings-center-dialog.component';
import { MainLayoutComponent } from './main-layout.component';

describe('MainLayoutComponent & Unified Settings Center', () => {
  let fixture: ComponentFixture<MainLayoutComponent>;
  let component: MainLayoutComponent;
  let layoutService: LayoutService;
  let adaptiveLayout: AdaptiveLayoutService;
  let practicanteSpy: jasmine.SpyObj<PracticanteGatewayPort>;

  beforeEach(async () => {
    window.localStorage.removeItem('santuario:layout-prefs');
    window.localStorage.removeItem('santuario:theme-prefs');
    window.localStorage.removeItem('santuario:practicante-profile');

    const authSpy = jasmine.createSpyObj<AuthGatewayPort>('AuthGatewayPort', [
      'login',
      'register',
      'setToken',
      'logout',
      'isAuthenticated',
    ]);
    authSpy.isAuthenticated.and.returnValue(true);

    const focusSpy = jasmine.createSpyObj<FocusGatewayPort>('FocusGatewayPort', [
      'loadCachedTask',
      'saveCachedTask',
      'createTask',
      'startCycle',
      'completeCycle',
    ]);
    focusSpy.loadCachedTask.and.returnValue(null);

    practicanteSpy = jasmine.createSpyObj<PracticanteGatewayPort>('PracticanteGatewayPort', [
      'getProfile',
      'updateProfile',
    ]);
    practicanteSpy.getProfile.and.returnValue(
      of({
        id: 'prac-1',
        nombre: 'Emerson',
        email: 'emerson@test.com',
        zonaHoraria: 'America/Lima',
      })
    );
    practicanteSpy.updateProfile.and.returnValue(
      of({
        id: 'prac-1',
        nombre: 'Emerson Dev',
        email: 'emerson@test.com',
        zonaHoraria: 'America/Bogota',
      })
    );

    await TestBed.configureTestingModule({
      imports: [MainLayoutComponent],
      providers: [
        provideRouter([]),
        { provide: AuthGatewayPort, useValue: authSpy },
        { provide: FocusGatewayPort, useValue: focusSpy },
        { provide: PracticanteGatewayPort, useValue: practicanteSpy },
      ],
    }).compileComponents();

    adaptiveLayout = TestBed.inject(AdaptiveLayoutService);
    adaptiveLayout.windowWidth.set(1280);
    layoutService = TestBed.inject(LayoutService);

    fixture = TestBed.createComponent(MainLayoutComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  afterEach(() => {
    component.settingsCenter.isOpen.set(false);
    component.settingsCenter.vtSource.set(null);
  });

  it('adjusts main horizontal offset to active navigation style', () => {
    layoutService.setNavigationStyle('Dock');
    expect(component.mainPaddingClass()).toBe('ps-0');
    expect(component.stageFrameClass()).not.toContain('rounded-[24px]');

    layoutService.setNavigationStyle('Clásica');
    layoutService.setSidebarCollapsed(false);
    expect(component.mainPaddingClass()).toBe('ps-64');
    expect(component.stageFrameClass()).toContain('rounded-[24px]');

    layoutService.setSidebarCollapsed(true);
    expect(component.mainPaddingClass()).toBe('ps-[76px]');

    layoutService.setNavigationStyle('Bonita');
    layoutService.setSidebarCollapsed(false);
    expect(component.mainPaddingClass()).toBe('ps-44');
    expect(component.stageFrameClass()).not.toContain('rounded-[24px]');
    expect(component.outerShellClass()).toContain('bg-surface');
    expect(component.outerShellClass()).not.toContain('bg-surface-low');
  });

  it('reserves bottom clearance on route-stage only when Dock mode is active', () => {
    const stage = (fixture.nativeElement as HTMLElement).querySelector('#route-stage');

    layoutService.setNavigationStyle('Dock');
    fixture.detectChanges();
    expect(stage?.className).toContain('pb-[calc(7.5rem+env(safe-area-inset-bottom))]');

    layoutService.setNavigationStyle('Clásica');
    layoutService.setSidebarCollapsed(true);
    fixture.detectChanges();
    expect(stage?.className).not.toContain('pb-[calc(7.5rem+env(safe-area-inset-bottom))]');
  });

    it('opens unified Settings Center dialog with 4 sections, clean header, live Pomodoro cadence, and updates LayoutService', () => {
    component.openSettings('pomodoro');
    fixture.detectChanges();

    const el = fixture.nativeElement as HTMLElement;
    const dialog = el.querySelector('m3-dialog dialog');
    expect(component.isSettingsOpen()).toBeTrue();
    expect(dialog?.textContent).toContain('Configuración');
    expect(dialog?.textContent).toContain('Perfil');
    expect(dialog?.textContent).toContain('Pomodoro');
    expect(dialog?.textContent).toContain('Notificaciones');
    expect(dialog?.textContent).toContain('Apariencia');
    expect(dialog?.textContent).not.toContain('Sonido y avisos');
    expect(dialog?.querySelector('.m3-dialog-footer [dialog-actions]')).toBeNull();
    expect(dialog?.textContent).toContain('25m enfoque · 5m pausa · 15m cada 4 ciclos');

    component.onDurationChange('focus', ['60']);
    fixture.detectChanges();
    expect(layoutService.focusMinutes()).toBe(60);
    expect(dialog?.textContent).toContain('60m enfoque');
  });

  it('validates password complexity on the client and uses peer slide on mobile section switches', () => {
    component.openSettings('profile');
    fixture.detectChanges();

    const dialogComp = fixture.debugElement.query(By.directive(SettingsCenterDialogComponent))
      .componentInstance as SettingsCenterDialogComponent;

    dialogComp.togglePasswordForm();
    dialogComp.currentPasswordDraft.set('OldPass1!');
    dialogComp.newPasswordDraft.set('simple');
    dialogComp.confirmPasswordDraft.set('simple');
    dialogComp.savePassword();
    fixture.detectChanges();

    expect(dialogComp.passwordFeedback()?.tone).toBe('error');
    expect(dialogComp.passwordFeedback()?.message).toContain('8 caracteres');

    const peerSpy = spyOn(component.stageOverlay, 'runPeerSlide').and.callFake((_dir, update) =>
      update()
    );
    adaptiveLayout.windowWidth.set(390);
    dialogComp.selectSection('pomodoro');
    fixture.detectChanges();

    expect(peerSpy).toHaveBeenCalledWith('forward', jasmine.any(Function), jasmine.anything());
    const slideTarget = peerSpy.calls.mostRecent().args[2] as HTMLElement | undefined;
    expect(slideTarget?.tagName).toBe('SECTION');
    expect(component.settingsCenter.activeSection()).toBe('pomodoro');
  });

  it('updates Practicante profile via PATCH /api/practicantes/me and handles invalid timezone errors', () => {
    component.openSettings('profile');
    fixture.detectChanges();

    const dialogComp = fixture.debugElement.query(By.directive(SettingsCenterDialogComponent))
      .componentInstance as SettingsCenterDialogComponent;

    expect(dialogComp.nombreDraft()).toBe('Emerson');
    expect(dialogComp.zonaHorariaDraft()).toBe('America/Lima');

    dialogComp.nombreDraft.set('Emerson Dev');
    dialogComp.zonaHorariaDraft.set('America/Bogota');
    expect(dialogComp.hasProfileChanges()).toBeTrue();

    dialogComp.saveProfile();
    fixture.detectChanges();

    expect(practicanteSpy.updateProfile).toHaveBeenCalledWith({
      nombre: 'Emerson Dev',
      zonaHoraria: 'America/Bogota',
    });
    expect(TestBed.inject(PracticanteProfileService).displayName()).toBe('Emerson Dev');
    expect(dialogComp.profileFeedback()?.tone).toBe('success');

    practicanteSpy.updateProfile.and.returnValue(
      throwError(() => ({ error: { message: 'Zona horaria IANA inválida' } }))
    );
    dialogComp.zonaHorariaDraft.set('America/Peru/Lima');
    dialogComp.saveProfile();
    fixture.detectChanges();

    expect(dialogComp.profileFeedback()?.tone).toBe('error');
    expect(dialogComp.profileFeedback()?.message).toContain('Zona horaria');
  });

  it('renders Appearance controls inside Settings Center without single-select checkmarks and adapts navigation by viewport', () => {
    component.openSettings('appearance');
    fixture.detectChanges();

    const el = fixture.nativeElement as HTMLElement;
    expect(el.textContent).toContain('Paleta de color');
    expect(el.textContent).not.toContain('Semilla OKLCH');
    expect(el.textContent).toContain('Piedra & Matcha');

    const swatches = Array.from(el.querySelectorAll<HTMLButtonElement>('.m3-color-swatch'));
    expect(swatches.length).toBe(10);
    expect(swatches.every((btn) => !btn.classList.contains('shadow-m3-level1'))).toBeTrue();
    expect(
      swatches.every((btn) => btn.style.background.includes('linear-gradient'))
    ).toBeTrue();
    const unselected = swatches.find((btn) => !btn.classList.contains('is-selected'))!;
    const selected = swatches.find((btn) => btn.classList.contains('is-selected'))!;
    expect(getComputedStyle(unselected).borderRadius).toBe('22px');
    expect(getComputedStyle(unselected).borderTopWidth).toBe('0px');
    expect(getComputedStyle(selected).borderRadius).toBe('12px');

    const getEnabledNavLabels = () =>
      Array.from(
        el.querySelectorAll<HTMLButtonElement>('[aria-label="Estilo de navegación"] button:not(:disabled)')
      ).map((btn) => btn.textContent?.trim());

    adaptiveLayout.windowWidth.set(390);
    fixture.detectChanges();
    expect(getEnabledNavLabels()).toEqual(['Dock']);

    adaptiveLayout.windowWidth.set(720);
    fixture.detectChanges();
    expect(getEnabledNavLabels()).toEqual(['Clásica', 'Dock']);

    adaptiveLayout.windowWidth.set(1280);
    fixture.detectChanges();
    expect(getEnabledNavLabels()).toEqual(['Clásica', 'Bonita', 'Dock']);
  });
});
