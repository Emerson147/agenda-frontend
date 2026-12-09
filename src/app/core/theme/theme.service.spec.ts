import { DOCUMENT } from '@angular/common';
import { TestBed } from '@angular/core/testing';
import { ThemeService } from './theme.service';

describe('ThemeService', () => {
  let service: ThemeService;
  let doc: Document;

  beforeEach(() => {
    TestBed.configureTestingModule({});
    service = TestBed.inject(ThemeService);
    doc = TestBed.inject(DOCUMENT);
  });

  afterEach(() => {
    doc.documentElement.style.removeProperty('--seed-hue');
    doc.documentElement.style.removeProperty('--seed-chroma');
    doc.documentElement.style.removeProperty('--secondary-hue');
    doc.documentElement.style.removeProperty('--secondary-chroma');
    doc.documentElement.style.removeProperty('--tertiary-hue');
    doc.documentElement.style.removeProperty('--tertiary-chroma');
    doc.documentElement.style.removeProperty('--theme-x');
    doc.documentElement.style.removeProperty('--theme-y');
    doc.documentElement.style.removeProperty('--theme-r');
    doc.documentElement.removeAttribute('data-contrast');
    doc.documentElement.removeAttribute('data-motion-scheme');
    doc.documentElement.removeAttribute('data-theme');
    doc.documentElement.classList.remove('dark', 'theme-transition', 'theme-transitioning');
  });

  it('initializes with Zen default OKLCH seed and clamps --seed-chroma safely', () => {
    expect(service.activePreset()).toBe('zen');
    expect(doc.documentElement.style.getPropertyValue('--seed-hue')).toBe('75');

    service.setThemeHue(155);
    expect(service.currentHue()).toBe(155);
    expect(doc.documentElement.style.getPropertyValue('--seed-hue')).toBe('155');

    service.setSeedChroma(0.08);
    expect(service.seedChroma()).toBe(0.08);
    expect(doc.documentElement.style.getPropertyValue('--seed-chroma')).toBe('0.08');

    service.setSeedChroma(0.5);
    expect(service.seedChroma()).toBe(0.22);

    service.setSeedChroma(-0.1);
    expect(service.seedChroma()).toBe(0);

    service.setSeedChroma(Number.NaN);
    expect(service.seedChroma()).toBe(0);
  });

  it('toggles data-motion-scheme between M3 Expressive and Minimalismo Zen Standard', () => {
    service.setMotionScheme('standard');
    expect(service.motionScheme()).toBe('standard');
    expect(doc.documentElement.getAttribute('data-motion-scheme')).toBe('standard');

    service.setMotionScheme('expressive');
    expect(service.motionScheme()).toBe('expressive');
    expect(doc.documentElement.getAttribute('data-motion-scheme')).toBeNull();
  });

  it('toggles data-contrast levels accurately', () => {
    service.setContrastLevel('high');
    expect(doc.documentElement.getAttribute('data-contrast')).toBe('high');

    service.setContrastLevel('medium');
    expect(doc.documentElement.getAttribute('data-contrast')).toBe('medium');

    service.setContrastLevel('standard');
    expect(doc.documentElement.getAttribute('data-contrast')).toBeNull();
  });

  it('toggles dark mode and syncs both .dark and data-theme="dark"', () => {
    spyOn(service, 'hasViewTransitions').and.returnValue(false);
    expect(service.isDarkMode()).toBeFalse();

    service.toggleThemeMode();
    expect(service.isDarkMode()).toBeTrue();
    expect(doc.documentElement.classList.contains('dark')).toBeTrue();
    expect(doc.documentElement.getAttribute('data-theme')).toBe('dark');

    service.toggleThemeMode();
    expect(service.isDarkMode()).toBeFalse();
    expect(doc.documentElement.classList.contains('dark')).toBeFalse();
    expect(doc.documentElement.getAttribute('data-theme')).toBeNull();
  });

  it('sets radial View Transition coordinates when toggling via pointer event', async () => {
    let wasTransitionClassActive = false;
    spyOn(doc, 'startViewTransition').and.callFake(((cb: ViewTransitionUpdateCallback) => {
      wasTransitionClassActive = doc.documentElement.classList.contains('theme-transition');
      cb();
      return {
        ready: Promise.resolve(),
        finished: Promise.resolve(),
        updateCallbackDone: Promise.resolve(),
        skipTransition: () => {},
        types: new Set<string>(),
      } as unknown as ViewTransition;
    }) as Document['startViewTransition']);

    service.toggleThemeMode(new MouseEvent('click', { clientX: 40, clientY: 50 }));
    await Promise.resolve();

    expect(wasTransitionClassActive).toBeTrue();
    expect(doc.documentElement.style.getPropertyValue('--theme-x')).toBe('40px');
    expect(doc.documentElement.style.getPropertyValue('--theme-y')).toBe('50px');
    expect(service.isDarkMode()).toBeTrue();
    expect(doc.documentElement.classList.contains('dark')).toBeTrue();
    expect(doc.documentElement.getAttribute('data-theme')).toBe('dark');
  });
});
