import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { AdaptiveLayoutService } from '../../../core/layout/adaptive-layout.service';
import { FocusGatewayPort } from '../../../core/ports/focus.gateway';
import { LayoutService } from '../../../core/services/layout.service';
import { SettingsCenterService } from '../../../core/services/settings-center.service';
import { LayoutSidebarComponent } from './layout-sidebar.component';

describe('LayoutSidebarComponent (M3 Expressive Navigation)', () => {
  let fixture: ComponentFixture<LayoutSidebarComponent>;
  let component: LayoutSidebarComponent;
  let layoutService: LayoutService;
  let adaptiveLayout: AdaptiveLayoutService;
  let settingsCenter: SettingsCenterService;

  beforeEach(async () => {
    window.localStorage.removeItem('santuario:layout-prefs');
    window.localStorage.removeItem('santuario:theme-prefs');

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
        { provide: FocusGatewayPort, useValue: focusSpy },
      ],
    }).compileComponents();

    adaptiveLayout = TestBed.inject(AdaptiveLayoutService);
    adaptiveLayout.windowWidth.set(1280);
    layoutService = TestBed.inject(LayoutService);
    layoutService.setNavigationStyle('Clásica');
    settingsCenter = TestBed.inject(SettingsCenterService);
    settingsCenter.isOpen.set(false);
    settingsCenter.vtSource.set(null);

    fixture = TestBed.createComponent(LayoutSidebarComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  afterEach(() => {
    settingsCenter.isOpen.set(false);
    settingsCenter.vtSource.set(null);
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

  it('opens the unified Settings Center directly in 1 click without an intermediate popover', () => {
    const el = fixture.nativeElement as HTMLElement;
    const prefsSpy = spyOn(component.openPreferences, 'emit');

    expect(el.textContent).toContain('Ritmo Pomodoro');
    expect(el.querySelector('button[aria-label="Cambiar a modo oscuro"]')).not.toBeNull();
    expect(el.querySelector('#sidebar-options-panel')).toBeNull();

    const trigger = el.querySelector<HTMLButtonElement>('button[aria-label="Configuración"]');
    expect(trigger).not.toBeNull();
    expect(trigger?.className).not.toContain('vt-options-container');

    trigger?.click();
    fixture.detectChanges();

    expect(prefsSpy).toHaveBeenCalled();
    expect(settingsCenter.isOpen()).toBeTrue();
    expect(settingsCenter.activeSection()).toBe('profile');
  });

  it('exposes Configuración trigger in Dock, Rail, Bonita, and Clásica modes', () => {
    const el = fixture.nativeElement as HTMLElement;

    for (const style of ['Clásica', 'Bonita', 'Rail', 'Dock'] as const) {
      layoutService.setNavigationStyle(style);
      fixture.detectChanges();
      const trigger = el.querySelector('button[aria-label="Configuración"]');
      expect(trigger).withContext(`Trigger in ${style} mode`).not.toBeNull();
    }
  });
});
