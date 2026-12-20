import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { AdaptiveLayoutService } from '../../../core/layout/adaptive-layout.service';
import { FocusGatewayPort } from '../../../core/ports/focus.gateway';
import { LayoutService } from '../../../core/services/layout.service';
import { SettingsCenterService } from '../../../core/services/settings-center.service';
import { LayoutSidebarComponent } from './layout-sidebar.component';

describe('LayoutSidebarComponent (M3 Expressive Collapsible Navigation)', () => {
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
    layoutService.setSidebarCollapsed(false);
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
    expect(links).toEqual(['/', '/agenda', '/calendar', '/sanctuary', '/bitacora']);
    expect(el.textContent).not.toContain('Crear transferencia');
  });

  it('collapses and expands in a single persistent DOM via button and Ctrl+B shortcut', () => {
    const el = fixture.nativeElement as HTMLElement;
    const aside = el.querySelector('aside');
    const firstNavLink = el.querySelector('nav a');
    const toggleBtn = el.querySelector<HTMLButtonElement>('button[aria-label="Contraer barra lateral"]');

    expect(aside?.className).toContain('w-64');
    expect(aside?.getAttribute('data-collapsed')).toBe('false');
    expect(toggleBtn?.getAttribute('aria-expanded')).toBe('true');

    toggleBtn?.click();
    fixture.detectChanges();

    expect(component.isCollapsed()).toBeTrue();
    expect(el.querySelector('aside')).toBe(aside);
    expect(el.querySelector('nav a')).toBe(firstNavLink);
    expect(aside?.className).toContain('w-[76px]');
    expect(aside?.getAttribute('data-collapsed')).toBe('true');
    expect(toggleBtn?.getAttribute('aria-expanded')).toBe('false');
    expect(toggleBtn?.getAttribute('aria-label')).toBe('Expandir barra lateral');

    // Ctrl+B expands back cleanly
    window.dispatchEvent(new KeyboardEvent('keydown', { key: 'b', ctrlKey: true, cancelable: true }));
    fixture.detectChanges();

    expect(component.isCollapsed()).toBeFalse();
    expect(aside?.className).toContain('w-64');
  });

  it('shows M3 rail tooltip on hover/focus when collapsed and dismisses it on Escape', () => {
    layoutService.setSidebarCollapsed(true);
    fixture.detectChanges();

    const el = fixture.nativeElement as HTMLElement;
    const firstLink = el.querySelector<HTMLAnchorElement>('nav a');
    firstLink?.dispatchEvent(new Event('focus'));
    fixture.detectChanges();

    expect(component.railTooltip()?.label).toBe('Dashboard');

    window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
    fixture.detectChanges();

    expect(component.railTooltip()).toBeNull();
  });

  it('switches cleanly between Clásica, boxless text-only Bonita, and Dock modes', () => {
    const el = fixture.nativeElement as HTMLElement;

    expect(el.querySelector('aside')?.getAttribute('data-layout')).toBe('clasica');
    expect(el.querySelector('aside')?.className).toContain('w-64');
    expect(el.querySelector('aside')?.className).toContain('bg-surface-low');

    layoutService.setNavigationStyle('Bonita');
    fixture.detectChanges();
    expect(component.isBonita()).toBeTrue();
    const bonitaAside = el.querySelector('aside');
    expect(bonitaAside?.getAttribute('data-layout')).toBe('bonita');
    expect(bonitaAside?.className).toContain('pointer-events-none');
    expect(bonitaAside?.className).not.toContain('bg-surface-box');
    // Text-only floating pills: no icons inside Bonita nav links and Button-Group-grade elastic spring
    expect(el.querySelectorAll('nav a .material-symbols-rounded').length).toBe(0);
    const navLinks = Array.from(el.querySelectorAll<HTMLAnchorElement>('nav a'));
    expect(navLinks[0]?.className).toContain('w-fit');
    expect(navLinks[3]?.className).toContain('m3-elastic-pill');

    // Clicking an inactive pill locks its morphed active state immediately without snapping back
    component.onNavItemClick('/sanctuary', false);
    fixture.detectChanges();
    expect(component.pendingNavPath()).toBe('/sanctuary');
    expect(navLinks[3]?.className).toContain('rounded-[12px]');
    expect(navLinks[3]?.className).toContain('bg-sec-box');
    component.pendingNavPath.set(null);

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

  it('exposes Configuración trigger across all styles and collapse states', () => {
    const el = fixture.nativeElement as HTMLElement;

    for (const style of ['Clásica', 'Bonita', 'Dock'] as const) {
      layoutService.setNavigationStyle(style);
      layoutService.setSidebarCollapsed(false);
      fixture.detectChanges();
      expect(el.querySelector('button[aria-label="Configuración"]'))
        .withContext(`Expanded trigger in ${style}`)
        .not.toBeNull();

      if (style !== 'Dock') {
        layoutService.setSidebarCollapsed(true);
        fixture.detectChanges();
        const collapsedTrigger = el.querySelector<HTMLButtonElement>('button[aria-label="Configuración"]');
        expect(collapsedTrigger)
          .withContext(`Collapsed trigger in ${style}`)
          .not.toBeNull();
        if (style === 'Clásica') {
          expect(collapsedTrigger?.classList.contains('w-11')).toBeTrue();
          expect(collapsedTrigger?.classList.contains('h-11')).toBeTrue();
        }
      }
    }
  });

  it('shows honest Próximo foco label with cycle dots and supports Ctrl+, shortcut for Settings', () => {
    component.tareaService.seleccionarTarea({
      id: 't-1',
      titulo: 'Refinar sidebar',
      pomodorosEstimados: 3,
      pomodorosCompletados: 1,
      completada: false,
    });
    fixture.detectChanges();

    const el = fixture.nativeElement as HTMLElement;
    expect(el.textContent).toContain('Próximo foco');
    expect(el.textContent).not.toContain('Foco en pausa');
    expect(el.textContent).toContain('1/3 ciclos');

    // Classic nav items morph from pill (22px) to rounded square (12px) when active
    const classicLinks = Array.from(el.querySelectorAll<HTMLAnchorElement>('nav a'));
    component.onNavItemClick('/calendar', false);
    fixture.detectChanges();
    expect(classicLinks[2]?.classList.contains('rounded-[12px]')).toBeTrue();
    expect(classicLinks[1]?.classList.contains('rounded-[22px]')).toBeTrue();
    component.pendingNavPath.set(null);

    // Ctrl+, opens and closes Settings Center cleanly
    window.dispatchEvent(new KeyboardEvent('keydown', { key: ',', ctrlKey: true, cancelable: true }));
    fixture.detectChanges();
    expect(settingsCenter.isOpen()).toBeTrue();

    window.dispatchEvent(new KeyboardEvent('keydown', { key: ',', ctrlKey: true, cancelable: true }));
    fixture.detectChanges();
    expect(settingsCenter.isOpen()).toBeFalse();
  });
});
