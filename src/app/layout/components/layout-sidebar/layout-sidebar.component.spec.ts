import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter, Router } from '@angular/router';
import { AdaptiveLayoutService } from '../../../core/layout/adaptive-layout.service';
import { AuthGatewayPort } from '../../../core/ports/auth.gateway';
import { FocusGatewayPort } from '../../../core/ports/focus.gateway';
import { LayoutService } from '../../../core/services/layout.service';
import { ContainerTransformOptions, ViewTransitionService } from '../../../core/services/view-transition.service';
import { LayoutSidebarComponent } from './layout-sidebar.component';

describe('LayoutSidebarComponent (M3 Expressive Navigation)', () => {
  let fixture: ComponentFixture<LayoutSidebarComponent>;
  let component: LayoutSidebarComponent;
  let layoutService: LayoutService;
  let adaptiveLayout: AdaptiveLayoutService;
  let authGatewaySpy: jasmine.SpyObj<AuthGatewayPort>;
  let viewTransitionSpy: jasmine.Spy<(options: ContainerTransformOptions) => null>;
  let router: Router;

  beforeEach(async () => {
    window.localStorage.removeItem('santuario:layout-prefs');
    window.localStorage.removeItem('santuario:theme-prefs');
    authGatewaySpy = jasmine.createSpyObj<AuthGatewayPort>('AuthGatewayPort', [
      'login',
      'register',
      'setToken',
      'logout',
      'isAuthenticated',
    ]);
    const focusSpy = jasmine.createSpyObj<FocusGatewayPort>('FocusGatewayPort', [
      'loadCachedTask',
      'saveCachedTask',
      'createTask',
      'startCycle',
      'completeCycle',
    ]);
    focusSpy.loadCachedTask.and.returnValue(null);

    await TestBed.configureTestingModule({
      imports: [LayoutSidebarComponent],
      providers: [
        provideRouter([]),
        { provide: AuthGatewayPort, useValue: authGatewaySpy },
        { provide: FocusGatewayPort, useValue: focusSpy },
        {
          provide: ViewTransitionService,
          useValue: {
            resolveCssToken: (_token: string, fallback: string) => fallback,
            startContainerTransform: (viewTransitionSpy = jasmine
              .createSpy('startContainerTransform')
              .and.callFake(({ action }: ContainerTransformOptions) => {
                action();
                return null;
              })),
          },
        },
      ],
    }).compileComponents();

    adaptiveLayout = TestBed.inject(AdaptiveLayoutService);
    adaptiveLayout.windowWidth.set(1280);
    layoutService = TestBed.inject(LayoutService);
    layoutService.setNavigationStyle('Clásica');

    router = TestBed.inject(Router);
    fixture = TestBed.createComponent(LayoutSidebarComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('renders unified Santuario de Enfoque brand and active route links only', () => {
    const el = fixture.nativeElement as HTMLElement;
    const links = Array.from(el.querySelectorAll('nav a')).map((a) => a.getAttribute('href'));

    expect(el.textContent).toContain('Santuario de Enfoque');
    expect(el.textContent).toContain('Dashboard');
    expect(el.textContent).not.toContain('Tablero');
    expect(links).toEqual(['/', '/agenda', '/calendar', '/sanctuary']);
    expect(el.textContent).not.toContain('Crear transferencia');
  });

  it('switches cleanly between Clásica, Bonita, Rail, and Dock modes', () => {
    const el = fixture.nativeElement as HTMLElement;

    expect(el.querySelector('aside')?.className).toContain('w-64');
    expect(el.querySelector('aside')?.className).toContain('rounded-e-m3-xl');

    layoutService.setNavigationStyle('Bonita');
    fixture.detectChanges();
    expect(component.isBonita()).toBeTrue();
    expect(el.querySelector('aside')?.className).toContain('rounded-m3-xl-inc');
    expect(el.querySelector('aside')?.className).toContain('m3-ceramic-surface');
    expect(el.querySelector('aside')?.className).toContain('top-3');
    expect(el.querySelector('aside')?.className).not.toContain('top-0');

    layoutService.setNavigationStyle('Rail');
    fixture.detectChanges();
    expect(component.isRail()).toBeTrue();
    expect(el.querySelector('aside')?.className).toContain('w-24');

    layoutService.setNavigationStyle('Dock');
    fixture.detectChanges();
    expect(component.isDock()).toBeTrue();
    expect(el.querySelector('aside')).toBeNull();
    expect(el.querySelector('nav')?.getAttribute('aria-label')).toBe('Navegación principal');
  });

  it('opens Opciones -> Apariencia M3 controls, emits openPreferences, and logs out cleanly', () => {
    const prefsSpy = spyOn(component.openPreferences, 'emit');
    const navigateSpy = spyOn(router, 'navigate').and.resolveTo(true);

    component.toggleOptionsMenu();
    fixture.detectChanges();
    const el = fixture.nativeElement as HTMLElement;
    expect(el.querySelector('m3-menu')).not.toBeNull();

    component.openAppearance();
    fixture.detectChanges();
    expect(el.querySelectorAll('m3-button-group').length).toBe(3);

    component.openPreferencesModal();
    fixture.detectChanges();
    expect(component.isOptionsOpen()).toBeFalse();
    expect(prefsSpy).toHaveBeenCalled();

    component.logout();
    expect(authGatewaySpy.logout).toHaveBeenCalled();
    expect(navigateSpy).toHaveBeenCalledWith(['/login']);
  });

  it('renders accessible dialog semantics, active theme label, quick theme toggle, and focus card', () => {
    const el = fixture.nativeElement as HTMLElement;

    expect(el.textContent).toContain('Ritmo Pomodoro');
    expect(el.querySelector('button[aria-label="Cambiar a modo oscuro"]')).not.toBeNull();

    component.toggleOptionsMenu();
    fixture.detectChanges();
    const optionsDialog = el.querySelector('#sidebar-options-panel');
    expect(optionsDialog?.getAttribute('role')).toBe('dialog');
    expect(optionsDialog?.getAttribute('aria-modal')).toBe('true');

    component.openAppearance();
    fixture.detectChanges();
    expect(el.textContent).toContain('Piedra & Matcha');
  });

  it('disables unavailable navigation styles on compact and medium viewports', () => {
    const el = fixture.nativeElement as HTMLElement;
    component.toggleOptionsMenu();
    component.openAppearance();
    fixture.detectChanges();

    const getEnabledNavLabels = () =>
      Array.from(
        el.querySelectorAll<HTMLButtonElement>('[aria-label="Estilo de navegación"] button:not(:disabled)')
      ).map((btn) => btn.textContent?.replace('check', '').trim());

    adaptiveLayout.windowWidth.set(390);
    fixture.detectChanges();
    expect(getEnabledNavLabels()).toEqual(['Dock']);

    adaptiveLayout.windowWidth.set(720);
    fixture.detectChanges();
    expect(getEnabledNavLabels()).toEqual(['Rail', 'Dock']);

    adaptiveLayout.windowWidth.set(1280);
    fixture.detectChanges();
    expect(getEnabledNavLabels()).toEqual(['Clásica', 'Bonita', 'Rail', 'Dock']);
  });

  it('transitions cleanly through closed -> options -> appearance -> closed states', () => {
    expect(component.popoverView()).toBe('closed');
    expect(component.isOptionsOpen()).toBeFalse();

    component.toggleOptionsMenu();
    expect(component.popoverView()).toBe('options');
    expect(component.isOptionsOpen()).toBeTrue();
    expect(component.isAppearanceOpen()).toBeFalse();

    component.openAppearance();
    expect(component.popoverView()).toBe('appearance');
    expect(component.isAppearanceOpen()).toBeTrue();

    component.closeAppearance();
    expect(component.popoverView()).toBe('options');

    component.closeOptionsMenu();
    expect(component.popoverView()).toBe('closed');
    expect(component.isOptionsOpen()).toBeFalse();
  });

  it('does not steal focus on outside pointerdown, but restores focus to trigger on Escape', async () => {
    const externalInput = document.createElement('input');
    document.body.appendChild(externalInput);

    try {
      component.toggleOptionsMenu();
      fixture.detectChanges();
      await Promise.resolve();

      externalInput.focus();
      const pointerEvent = new PointerEvent('pointerdown', { bubbles: true });
      Object.defineProperty(pointerEvent, 'target', { value: externalInput });
      component.onDocumentPointerDown(pointerEvent);
      fixture.detectChanges();
      await Promise.resolve();

      expect(component.isOptionsOpen()).toBeFalse();
      expect(document.activeElement).toBe(externalInput);

      // Opening again and closing via Escape restores focus to the trigger button.
      component.toggleOptionsMenu();
      fixture.detectChanges();
      await Promise.resolve();

      component.onEscape();
      fixture.detectChanges();
      await Promise.resolve();

      const trigger = (fixture.nativeElement as HTMLElement).querySelector('button[aria-label="Opciones"]');
      expect(component.isOptionsOpen()).toBeFalse();
      expect(document.activeElement).toBe(trigger);
    } finally {
      externalInput.remove();
    }
  });

  it('keeps focus inside the dialog when switching navigation style with Appearance open', async () => {
    component.toggleOptionsMenu();
    component.openAppearance();
    fixture.detectChanges();
    await Promise.resolve();

    layoutService.setNavigationStyle('Dock');
    fixture.detectChanges();
    await Promise.resolve();

    const activePanel = (fixture.nativeElement as HTMLElement).querySelector('#sidebar-options-panel');
    expect(component.isDock()).toBeTrue();
    expect(component.popoverView()).toBe('appearance');
    expect(activePanel).not.toBeNull();
    expect(activePanel?.contains(document.activeElement)).toBeTrue();
  });

  it('matches Container Transform border radii to M3 panel tokens (28px options, 32px appearance)', () => {
    component.toggleOptionsMenu();
    expect(viewTransitionSpy.calls.mostRecent().args[0].borderRadiusPair).toEqual(['16px', '28px']);

    component.openAppearance();
    expect(viewTransitionSpy.calls.mostRecent().args[0].borderRadiusPair).toEqual(['28px', '32px']);

    component.closeOptionsMenu();
    expect(viewTransitionSpy.calls.mostRecent().args[0].borderRadiusPair).toEqual(['32px', '16px']);
  });
});
