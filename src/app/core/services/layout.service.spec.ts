import { TestBed } from '@angular/core/testing';
import { AdaptiveLayoutService } from '../layout/adaptive-layout.service';
import { LayoutService } from './layout.service';

describe('LayoutService', () => {
  let service: LayoutService;
  let adaptiveLayout: AdaptiveLayoutService;

  beforeEach(() => {
    window.localStorage.removeItem('santuario:layout-prefs');
    window.localStorage.removeItem('santuario:theme-prefs');
    TestBed.configureTestingModule({});
    service = TestBed.inject(LayoutService);
    adaptiveLayout = TestBed.inject(AdaptiveLayoutService);
  });

  afterEach(() => {
    window.localStorage.removeItem('santuario:layout-prefs');
    window.localStorage.removeItem('santuario:theme-prefs');
  });

  it('defaults to Dock mode, expanded sidebar preference, and Pomodoro baseline durations', () => {
    expect(service.navigationStyle()).toBe('Dock');
    expect(service.sidebarCollapsed()).toBeFalse();
    expect(service.focusMinutes()).toBe(25);
    expect(service.shortBreakMinutes()).toBe(5);
    expect(service.longBreakMinutes()).toBe(15);
    expect(service.chimeEnabled()).toBeTrue();
  });

  it('adapts wide drawer modes to collapsed rail on medium tablets and Dock on compact phones', () => {
    service.setNavigationStyle('Clásica');

    adaptiveLayout.windowWidth.set(1280);
    expect(service.effectiveNavigationStyle()).toBe('Clásica');
    expect(service.isSidebarCollapsed()).toBeFalse();
    expect(service.canToggleSidebarCollapse()).toBeTrue();

    adaptiveLayout.windowWidth.set(720);
    expect(service.effectiveNavigationStyle()).toBe('Clásica');
    expect(service.isSidebarCollapsed()).toBeTrue();
    expect(service.canToggleSidebarCollapse()).toBeFalse();

    adaptiveLayout.windowWidth.set(390);
    expect(service.effectiveNavigationStyle()).toBe('Dock');
    expect(service.isSidebarCollapsed()).toBeFalse();
    expect(service.canToggleSidebarCollapse()).toBeFalse();

    // Bonita stays open & non-collapsible on desktop, folding into compact Clásica rail on tablets
    service.setNavigationStyle('Bonita');
    adaptiveLayout.windowWidth.set(1280);
    expect(service.effectiveNavigationStyle()).toBe('Bonita');
    expect(service.isSidebarCollapsed()).toBeFalse();
    expect(service.canToggleSidebarCollapse()).toBeFalse();

    adaptiveLayout.windowWidth.set(720);
    expect(service.effectiveNavigationStyle()).toBe('Clásica');
    expect(service.isSidebarCollapsed()).toBeTrue();
  });

  it('updates timer and chime preferences cleanly while ignoring non-positive minutes', () => {
    service.setFocusMinutes(45);
    service.setShortBreakMinutes(10);
    service.setLongBreakMinutes(20);
    service.setChimeEnabled(false);

    expect(service.focusMinutes()).toBe(45);
    expect(service.shortBreakMinutes()).toBe(10);
    expect(service.longBreakMinutes()).toBe(20);
    expect(service.chimeEnabled()).toBeFalse();

    service.setFocusMinutes(0);
    expect(service.focusMinutes()).toBe(45);
  });

  it('persists and restores navigation style, sidebarCollapsed, and timer preferences', () => {
    service.setNavigationStyle('Bonita');
    service.toggleSidebarCollapsed();
    service.setFocusMinutes(50);
    service.setChimeEnabled(false);

    TestBed.resetTestingModule();
    TestBed.configureTestingModule({});
    const restored = TestBed.inject(LayoutService);

    expect(restored.navigationStyle()).toBe('Bonita');
    expect(restored.sidebarCollapsed()).toBeTrue();
    expect(restored.focusMinutes()).toBe(50);
    expect(restored.chimeEnabled()).toBeFalse();
  });

  it('migrates legacy persisted Rail style to collapsed Clásica cleanly', () => {
    window.localStorage.setItem(
      'santuario:layout-prefs',
      JSON.stringify({ navigationStyle: 'Rail' })
    );

    TestBed.resetTestingModule();
    TestBed.configureTestingModule({});
    const migrated = TestBed.inject(LayoutService);

    expect(migrated.navigationStyle()).toBe('Clásica');
    expect(migrated.sidebarCollapsed()).toBeTrue();
  });

  it('hydrates Pomodoro, timeFormat, and theme preferences from remote profile preferences', () => {
    service.applyRemotePreferences({
      formatoHora: '24h',
      duracionEnfoqueMin: 45,
      pausaCortaMin: 10,
      pausaLargaMin: 20,
      intervaloPausaLarga: 3,
      semillaTema: 'ocean',
      estiloNavegacion: 'Bonita',
      sonidoActivo: false,
      perfilSonido: 'crystal',
      volumenSonido: 55,
    });

    expect(service.timeFormat()).toBe('24h');
    expect(service.focusMinutes()).toBe(45);
    expect(service.shortBreakMinutes()).toBe(10);
    expect(service.longBreakMinutes()).toBe(20);
    expect(service.longBreakInterval()).toBe(3);
    expect(service.themeColor()).toBe('ocean');
    expect(service.navigationStyle()).toBe('Bonita');
    expect(service.chimeEnabled()).toBeFalse();
    expect(service.soundProfile()).toBe('crystal');
    expect(service.soundVolume()).toBe(55);
  });
});
