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

  it('defaults to Dock mode and Pomodoro sanctuary baseline durations', () => {
    expect(service.navigationStyle()).toBe('Dock');
    expect(service.focusMinutes()).toBe(25);
    expect(service.shortBreakMinutes()).toBe(5);
    expect(service.longBreakMinutes()).toBe(15);
    expect(service.chimeEnabled()).toBeTrue();
  });

  it('adapts wide drawer modes to Rail on medium tablets and Dock on compact phones', () => {
    service.setNavigationStyle('Clásica');

    adaptiveLayout.windowWidth.set(1280);
    expect(service.effectiveNavigationStyle()).toBe('Clásica');

    adaptiveLayout.windowWidth.set(720);
    expect(service.effectiveNavigationStyle()).toBe('Rail');

    adaptiveLayout.windowWidth.set(390);
    expect(service.effectiveNavigationStyle()).toBe('Dock');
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

  it('persists and restores navigation style and timer preferences from localStorage', () => {
    service.setNavigationStyle('Rail');
    service.setFocusMinutes(50);
    service.setChimeEnabled(false);

    TestBed.resetTestingModule();
    TestBed.configureTestingModule({});
    const restored = TestBed.inject(LayoutService);

    expect(restored.navigationStyle()).toBe('Rail');
    expect(restored.focusMinutes()).toBe(50);
    expect(restored.chimeEnabled()).toBeFalse();
  });
});
