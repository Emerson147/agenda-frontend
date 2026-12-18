import { DOCUMENT } from '@angular/common';
import { TestBed } from '@angular/core/testing';
import { ThemeService } from './theme.service';

describe('ThemeService', () => {
  let service: ThemeService;
  let doc: Document;

  beforeEach(() => {
    window.localStorage.removeItem('santuario:theme-prefs');
    TestBed.configureTestingModule({});
    service = TestBed.inject(ThemeService);
    doc = TestBed.inject(DOCUMENT);
  });

  afterEach(() => {
    window.localStorage.removeItem('santuario:theme-prefs');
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
    doc.documentElement.classList.remove(
      'dark',
      'theme-transition',
      'theme-transition-reverse',
      'theme-transitioning',
      'vt-route-nav'
    );
    doc.querySelector('meta[name="color-scheme"]')?.remove();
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
        skipTransition: () => { },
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

  it('persists and restores theme preferences from localStorage', () => {
    spyOn(service, 'hasViewTransitions').and.returnValue(false);
    service.applySeedPreset('matcha');
    service.setContrastLevel('high');
    service.setMotionScheme('standard');
    service.setDarkMode(true);

    TestBed.resetTestingModule();
    TestBed.configureTestingModule({});
    const restored = TestBed.inject(ThemeService);

    expect(restored.activePreset()).toBe('matcha');
    expect(restored.contrastLevel()).toBe('high');
    expect(restored.motionScheme()).toBe('standard');
    expect(restored.isDarkMode()).toBeTrue();
  });

  it('anchors radial View Transition to trigger center when activated via keyboard (0, 0)', async () => {
    spyOn(doc, 'startViewTransition').and.callFake(((cb: ViewTransitionUpdateCallback) => {
      cb();
      return {
        ready: Promise.resolve(),
        finished: Promise.resolve(),
        updateCallbackDone: Promise.resolve(),
        skipTransition: () => { },
        types: new Set<string>(),
      } as unknown as ViewTransition;
    }) as Document['startViewTransition']);

    const trigger = doc.createElement('button');
    spyOn(trigger, 'getBoundingClientRect').and.returnValue({
      left: 100,
      top: 200,
      width: 48,
      height: 40,
      right: 148,
      bottom: 240,
      x: 100,
      y: 200,
      toJSON: () => ({}),
    });

    const keyboardClick = new MouseEvent('click', { clientX: 0, clientY: 0 });
    Object.defineProperty(keyboardClick, 'currentTarget', { value: trigger });

    service.toggleThemeMode(keyboardClick);
    await Promise.resolve();

    expect(doc.documentElement.style.getPropertyValue('--theme-x')).toBe('124px');
    expect(doc.documentElement.style.getPropertyValue('--theme-y')).toBe('220px');
  });

  it('keeps .theme-transition active when a rapid superseded transition aborts', async () => {
    let rejectFirst!: (reason?: unknown) => void;
    let resolveSecond!: () => void;

    const firstFinished = new Promise<void>((_, reject) => {
      rejectFirst = reject;
    });
    const secondFinished = new Promise<void>((resolve) => {
      resolveSecond = resolve;
    });

    const queue = [firstFinished, secondFinished];
    spyOn(doc, 'startViewTransition').and.callFake(((cb: ViewTransitionUpdateCallback) => {
      cb();
      return {
        ready: Promise.resolve(),
        finished: queue.shift()!,
        updateCallbackDone: Promise.resolve(),
        skipTransition: () => { },
        types: new Set<string>(),
      } as unknown as ViewTransition;
    }) as Document['startViewTransition']);

    service.toggleThemeMode(new MouseEvent('click', { clientX: 40, clientY: 50 }));
    service.toggleThemeMode(new MouseEvent('click', { clientX: 40, clientY: 50 }));

    rejectFirst(new DOMException('Transition aborted', 'AbortError'));
    await new Promise((resolve) => setTimeout(resolve, 0));

    expect(doc.documentElement.classList.contains('theme-transition')).toBeTrue();

    resolveSecond();
    await new Promise((resolve) => setTimeout(resolve, 0));

    expect(doc.documentElement.classList.contains('theme-transition')).toBeFalse();
  });

  it('animates radial clipPath via WAAPI on ::view-transition-new(root) and respects motion scheme duration', async () => {
    const animateSpy = spyOn(doc.documentElement, 'animate').and.returnValue({
      cancel: jasmine.createSpy('cancel'),
    } as unknown as Animation);

    spyOn(doc, 'startViewTransition').and.callFake(((cb: ViewTransitionUpdateCallback) => {
      cb();
      return {
        ready: Promise.resolve(),
        finished: Promise.resolve(),
        updateCallbackDone: Promise.resolve(),
        skipTransition: () => { },
        types: new Set<string>(),
      } as unknown as ViewTransition;
    }) as Document['startViewTransition']);

    doc.documentElement.classList.add('vt-route-nav');
    service.setMotionScheme('expressive');
    service.toggleThemeMode(new MouseEvent('click', { clientX: 40, clientY: 50 }));
    await new Promise((resolve) => setTimeout(resolve, 0));

    expect(doc.documentElement.classList.contains('vt-route-nav')).toBeFalse();
    expect(animateSpy).toHaveBeenCalledTimes(1);
    const [keyframes, options] = animateSpy.calls.mostRecent().args as [
      { clipPath: string[] },
      KeyframeAnimationOptions,
    ];
    expect(keyframes.clipPath[0]).toBe('circle(0px at 40px 50px)');
    expect(keyframes.clipPath[1]).toMatch(/^circle\(\d+px at 40px 50px\)$/);
    expect(options.pseudoElement).toBe('::view-transition-new(root)');
    expect(options.duration).toBe(560);
    expect(options.easing).toBe('cubic-bezier(0.35, 0, 0.2, 1)');
    expect(JSON.parse(window.localStorage.getItem('santuario:theme-prefs') ?? '{}').isDark).toBeTrue();

    service.setMotionScheme('standard');
    let hadReverseClassDuringLightReturn = false;
    (doc.startViewTransition as jasmine.Spy).and.callFake(((cb: ViewTransitionUpdateCallback) => {
      hadReverseClassDuringLightReturn = doc.documentElement.classList.contains('theme-transition-reverse');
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
    await new Promise((resolve) => setTimeout(resolve, 0));

    expect(hadReverseClassDuringLightReturn).toBeTrue();
    expect(doc.documentElement.classList.contains('theme-transition-reverse')).toBeFalse();
    const [reverseKeyframes, zenOptions] = animateSpy.calls.mostRecent().args as [
      { clipPath: string[] },
      KeyframeAnimationOptions,
    ];
    expect(reverseKeyframes.clipPath[0]).toMatch(/^circle\(\d+px at 40px 50px\)$/);
    expect(reverseKeyframes.clipPath[1]).toBe('circle(0px at 40px 50px)');
    expect(zenOptions.pseudoElement).toBe('::view-transition-old(root)');
    expect(zenOptions.duration).toBe(420);
  });

  it('syncs meta[name="color-scheme"] and avoids opaque overlay fallback when View Transitions are unavailable', () => {
    const meta = doc.createElement('meta');
    meta.setAttribute('name', 'color-scheme');
    meta.setAttribute('content', 'light dark');
    doc.head.appendChild(meta);

    spyOn(service, 'hasViewTransitions').and.returnValue(false);
    const bodyChildrenBefore = doc.body.children.length;

    service.toggleThemeMode(new MouseEvent('click', { clientX: 24, clientY: 24 }));

    expect(service.isDarkMode()).toBeTrue();
    expect(meta.getAttribute('content')).toBe('dark');
    expect(doc.body.children.length).toBe(bodyChildrenBefore);

    service.toggleThemeMode(new MouseEvent('click', { clientX: 24, clientY: 24 }));
    expect(meta.getAttribute('content')).toBe('light');
  });

  it('applies harmonious non-green tertiary hues for non-botanical presets like Bruma Oceánica', () => {
    service.applySeedPreset('ocean', false);
    expect(doc.documentElement.style.getPropertyValue('--seed-hue')).toBe('222');
    expect(doc.documentElement.style.getPropertyValue('--tertiary-hue')).toBe('248');

    for (const id of ['ocean', 'indigo', 'terracotta', 'amber', 'plum', 'sakura'] as const) {
      service.applySeedPreset(id, false);
      const tertiaryHue = Number(doc.documentElement.style.getPropertyValue('--tertiary-hue'));
      expect(tertiaryHue < 120 || tertiaryHue > 175)
        .withContext(`Preset "${id}" should not leak green tertiary hue (${tertiaryHue})`)
        .toBeTrue();
    }
  });
});
