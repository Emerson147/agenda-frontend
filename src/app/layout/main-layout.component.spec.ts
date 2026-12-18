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

  it('opens unified Settings Center dialog with 4 sections and updates LayoutService timer values', () => {
    component.openSettings('pomodoro');
    fixture.detectChanges();

    const el = fixture.nativeElement as HTMLElement;
    const dialog = el.querySelector('m3-dialog dialog');
    expect(component.isSettingsOpen()).toBeTrue();
    expect(dialog?.textContent).toContain('Configuración');
    expect(dialog?.textContent).toContain('Perfil');
    expect(dialog?.textContent).toContain('Pomodoro');
    expect(dialog?.textContent).toContain('Sonido y avisos');
    expect(dialog?.textContent).toContain('Apariencia');

    component.onDurationChange('focus', ['45']);
    expect(layoutService.focusMinutes()).toBe(45);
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

  it('renders Appearance controls inside Settings Center and adapts available navigation styles by viewport', () => {
    component.openSettings('appearance');
    fixture.detectChanges();

    const el = fixture.nativeElement as HTMLElement;
    expect(el.textContent).toContain('Piedra & Matcha');

    const getEnabledNavLabels = () =>
      Array.from(
        el.querySelectorAll<HTMLButtonElement>('[aria-label="Estilo de navegación"] button:not(:disabled)')
      ).map((btn) => btn.textContent?.replace('check', '').trim());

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
