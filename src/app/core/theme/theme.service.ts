import { DOCUMENT } from '@angular/common';
import { ApplicationRef, inject, Injectable, NgZone, signal } from '@angular/core';
import { readJsonStorage, writeJsonStorage } from '../adapters/storage.helper';

export type ContrastLevel = 'standard' | 'medium' | 'high';
export type MotionScheme = 'expressive' | 'standard';

interface StoredThemePrefs {
  preset?: ThemeColor;
  isDark?: boolean;
  contrast?: ContrastLevel;
  motion?: MotionScheme;
}

const THEME_STORAGE_KEY = 'santuario:theme-prefs';
const VALID_CONTRAST_LEVELS: ReadonlySet<ContrastLevel> = new Set(['standard', 'medium', 'high']);
const VALID_MOTION_SCHEMES: ReadonlySet<MotionScheme> = new Set(['expressive', 'standard']);
const RADIAL_DURATION_EXPRESSIVE_MS = 560;
const RADIAL_DURATION_STANDARD_MS = 420;
const RADIAL_EASING = 'cubic-bezier(0.35, 0, 0.2, 1)';

export type ThemeColor =
  | 'zen'
  | 'obsidian'
  | 'matcha'
  | 'forest'
  | 'ocean'
  | 'indigo'
  | 'terracotta'
  | 'amber'
  | 'plum'
  | 'sakura';

export interface ThemeSeedPreset {
  readonly id: ThemeColor;
  readonly label: string;
  readonly seedHue: number;
  readonly seedChroma: number;
  readonly secondaryHue: number;
  readonly secondaryChroma: number;
  readonly tertiaryHue: number;
  readonly tertiaryChroma: number;
  readonly previewBg: string;
}

export const THEME_SEED_PRESETS: ReadonlyArray<ThemeSeedPreset> = [
  {
    id: 'zen',
    label: 'Piedra & Matcha',
    seedHue: 75,
    seedChroma: 0.015,
    secondaryHue: 70,
    secondaryChroma: 0.025,
    tertiaryHue: 153,
    tertiaryChroma: 0.052,
    previewBg: 'linear-gradient(135deg, oklch(88% 0.018 78), oklch(54% 0.068 152))',
  },
  {
    id: 'obsidian',
    label: 'Obsidiana & Bambú',
    seedHue: 260,
    seedChroma: 0.012,
    secondaryHue: 75,
    secondaryChroma: 0.02,
    tertiaryHue: 155,
    tertiaryChroma: 0.05,
    previewBg: 'linear-gradient(135deg, oklch(38% 0.014 260), oklch(20% 0.014 260))',
  },
  {
    id: 'matcha',
    label: 'Matcha Ceremonial',
    seedHue: 150,
    seedChroma: 0.048,
    secondaryHue: 132,
    secondaryChroma: 0.032,
    tertiaryHue: 72,
    tertiaryChroma: 0.048,
    previewBg: 'linear-gradient(135deg, oklch(78% 0.072 150), oklch(50% 0.082 150))',
  },
  {
    id: 'forest',
    label: 'Bosque Musgo',
    seedHue: 138,
    seedChroma: 0.055,
    secondaryHue: 112,
    secondaryChroma: 0.03,
    tertiaryHue: 52,
    tertiaryChroma: 0.052,
    previewBg: 'linear-gradient(135deg, oklch(68% 0.078 138), oklch(42% 0.078 138))',
  },
  {
    id: 'ocean',
    label: 'Bruma Oceánica',
    seedHue: 222,
    seedChroma: 0.048,
    secondaryHue: 205,
    secondaryChroma: 0.032,
    tertiaryHue: 248,
    tertiaryChroma: 0.058,
    previewBg: 'linear-gradient(135deg, oklch(76% 0.075 222), oklch(48% 0.088 246))',
  },
  {
    id: 'indigo',
    label: 'Tinta Sumi',
    seedHue: 258,
    seedChroma: 0.052,
    secondaryHue: 238,
    secondaryChroma: 0.034,
    tertiaryHue: 292,
    tertiaryChroma: 0.056,
    previewBg: 'linear-gradient(135deg, oklch(73% 0.082 258), oklch(45% 0.092 288))',
  },
  {
    id: 'terracotta',
    label: 'Arcilla Kintsugi',
    seedHue: 44,
    seedChroma: 0.058,
    secondaryHue: 62,
    secondaryChroma: 0.034,
    tertiaryHue: 78,
    tertiaryChroma: 0.062,
    previewBg: 'linear-gradient(135deg, oklch(76% 0.095 44), oklch(55% 0.098 70))',
  },
  {
    id: 'amber',
    label: 'Ámbar Tibio',
    seedHue: 80,
    seedChroma: 0.054,
    secondaryHue: 66,
    secondaryChroma: 0.032,
    tertiaryHue: 42,
    tertiaryChroma: 0.06,
    previewBg: 'linear-gradient(135deg, oklch(82% 0.095 82), oklch(58% 0.098 46))',
  },
  {
    id: 'plum',
    label: 'Ciruela Serena',
    seedHue: 315,
    seedChroma: 0.048,
    secondaryHue: 292,
    secondaryChroma: 0.03,
    tertiaryHue: 348,
    tertiaryChroma: 0.056,
    previewBg: 'linear-gradient(135deg, oklch(74% 0.082 315), oklch(48% 0.088 346))',
  },
  {
    id: 'sakura',
    label: 'Sakura Tenue',
    seedHue: 352,
    seedChroma: 0.05,
    secondaryHue: 14,
    secondaryChroma: 0.03,
    tertiaryHue: 318,
    tertiaryChroma: 0.054,
    previewBg: 'linear-gradient(135deg, oklch(80% 0.078 352), oklch(56% 0.088 320))',
  },
];

@Injectable({
  providedIn: 'root'
})
export class ThemeService {
  private readonly document = inject(DOCUMENT);
  private readonly appRef = inject(ApplicationRef);
  private readonly ngZone = inject(NgZone);
  private readonly storedPrefs = this.readStoredPrefs();
  private transitionSeq = 0;
  private activeTransitionAnim: Animation | null = null;

  readonly presets = THEME_SEED_PRESETS;
  readonly activePreset = signal<ThemeColor>(this.readInitialPreset());
  readonly isDarkMode = signal<boolean>(this.readInitialDarkState());
  readonly currentHue = signal<number>(75);
  readonly seedChroma = signal<number>(0.015);
  readonly contrastLevel = signal<ContrastLevel>(this.readInitialContrastLevel());
  readonly motionScheme = signal<MotionScheme>(this.readInitialMotionScheme());

  constructor() {
    this.applySeedPreset(this.activePreset(), false);
    this.syncDarkDomState(this.isDarkMode());
    this.syncContrastDomState(this.contrastLevel());
    this.syncMotionDomState(this.motionScheme());
  }

  applySeedPreset(id: ThemeColor, persist = true): void {
    const preset = this.presets.find(p => p.id === id);
    if (!preset) return;

    this.activePreset.set(id);
    this.currentHue.set(preset.seedHue);
    this.seedChroma.set(preset.seedChroma);

    const rootStyle = this.document.documentElement?.style;
    if (rootStyle) {
      rootStyle.setProperty('--seed-hue', String(preset.seedHue));
      rootStyle.setProperty('--seed-chroma', String(preset.seedChroma));
      rootStyle.setProperty('--secondary-hue', String(preset.secondaryHue));
      rootStyle.setProperty('--secondary-chroma', String(preset.secondaryChroma));
      rootStyle.setProperty('--tertiary-hue', String(preset.tertiaryHue));
      rootStyle.setProperty('--tertiary-chroma', String(preset.tertiaryChroma));
    }

    if (persist) {
      this.persistPrefs();
    }
  }

  setThemeHue(hue: number): void {
    if (!Number.isFinite(hue)) return;
    this.currentHue.set(hue);
    this.document.documentElement?.style.setProperty('--seed-hue', hue.toString());
  }

  setSeedChroma(chroma: number): void {
    if (!Number.isFinite(chroma)) return;
    const clamped = Math.min(0.22, Math.max(0, Number(chroma.toFixed(3))));
    this.seedChroma.set(clamped);
    this.document.documentElement?.style.setProperty('--seed-chroma', clamped.toString());
  }

  setContrastLevel(level: ContrastLevel): void {
    this.contrastLevel.set(level);
    this.syncContrastDomState(level);
    this.persistPrefs();
  }

  setMotionScheme(scheme: MotionScheme): void {
    this.motionScheme.set(scheme);
    this.syncMotionDomState(scheme);
    this.persistPrefs();
  }

  hydratePreferences(prefs: {
    preset?: string;
    isDark?: boolean;
    contrast?: string;
    motion?: string;
  }): void {
    let changed = false;
    if (
      prefs.preset &&
      this.presets.some((p) => p.id === prefs.preset) &&
      this.activePreset() !== prefs.preset
    ) {
      this.applySeedPreset(prefs.preset as ThemeColor, false);
      changed = true;
    }
    if (typeof prefs.isDark === 'boolean' && this.isDarkMode() !== prefs.isDark) {
      this.applyThemeState(prefs.isDark, false);
      changed = true;
    }
    if (
      prefs.contrast &&
      VALID_CONTRAST_LEVELS.has(prefs.contrast as ContrastLevel) &&
      this.contrastLevel() !== prefs.contrast
    ) {
      this.contrastLevel.set(prefs.contrast as ContrastLevel);
      this.syncContrastDomState(prefs.contrast as ContrastLevel);
      changed = true;
    }
    if (
      prefs.motion &&
      VALID_MOTION_SCHEMES.has(prefs.motion as MotionScheme) &&
      this.motionScheme() !== prefs.motion
    ) {
      this.motionScheme.set(prefs.motion as MotionScheme);
      this.syncMotionDomState(prefs.motion as MotionScheme);
      changed = true;
    }
    if (changed) {
      this.persistPrefs();
    }
  }

  toggleThemeMode(event?: MouseEvent): void {
    this.setDarkMode(!this.isDarkMode(), event);
  }

  setDarkMode(nextDark: boolean, event?: MouseEvent): void {
    if (this.isDarkMode() === nextDark) return;
    if (this.prefersReducedMotion() || !this.hasViewTransitions()) {
      this.applyThemeState(nextDark);
      return;
    }
    if (event) {
      this.runRadialViewTransition(nextDark, event);
    } else {
      this.runCrossfadeViewTransition(nextDark);
    }
  }

  hasViewTransitions(): boolean {
    return typeof (this.document as unknown as { startViewTransition?: unknown }).startViewTransition === 'function';
  }

  private readStoredPrefs(): StoredThemePrefs | null {
    return readJsonStorage<StoredThemePrefs>(this.document, THEME_STORAGE_KEY);
  }

  private persistPrefs(): void {
    writeJsonStorage<StoredThemePrefs>(this.document, THEME_STORAGE_KEY, {
      preset: this.activePreset(),
      isDark: this.isDarkMode(),
      contrast: this.contrastLevel(),
      motion: this.motionScheme(),
    });
  }

  private readInitialPreset(): ThemeColor {
    const candidate = this.storedPrefs?.preset;
    return candidate && THEME_SEED_PRESETS.some((p) => p.id === candidate) ? candidate : 'zen';
  }

  private readInitialContrastLevel(): ContrastLevel {
    const candidate = this.storedPrefs?.contrast;
    return candidate && VALID_CONTRAST_LEVELS.has(candidate) ? candidate : 'standard';
  }

  private readInitialDarkState(): boolean {
    if (typeof this.storedPrefs?.isDark === 'boolean') {
      return this.storedPrefs.isDark;
    }
    const root = this.document.documentElement;
    if (!root) return false;
    return root.classList.contains('dark') || root.getAttribute('data-theme') === 'dark';
  }

  private readInitialMotionScheme(): MotionScheme {
    const candidate = this.storedPrefs?.motion;
    if (candidate && VALID_MOTION_SCHEMES.has(candidate)) {
      return candidate;
    }
    const root = this.document.documentElement;
    if (!root) return 'standard';
    return root.getAttribute('data-motion-scheme') === 'standard' ? 'standard' : 'expressive';
  }

  private syncContrastDomState(level: ContrastLevel): void {
    const root = this.document.documentElement;
    if (!root) return;
    if (level === 'standard') {
      root.removeAttribute('data-contrast');
    } else {
      root.setAttribute('data-contrast', level);
    }
  }

  private syncMotionDomState(scheme: MotionScheme): void {
    const root = this.document.documentElement;
    if (!root) return;
    if (scheme === 'standard') {
      root.setAttribute('data-motion-scheme', 'standard');
    } else {
      root.removeAttribute('data-motion-scheme');
    }
  }

  private syncDarkDomState(isDark: boolean, explicitOverride = false): void {
    const root = this.document.documentElement;
    if (!root) return;
    root.classList.toggle('dark', isDark);
    if (isDark) {
      root.setAttribute('data-theme', 'dark');
    } else {
      root.removeAttribute('data-theme');
    }
    if (explicitOverride || typeof this.storedPrefs?.isDark === 'boolean') {
      this.document
        .querySelector('meta[name="color-scheme"]')
        ?.setAttribute('content', isDark ? 'dark' : 'light');
    }
  }

  private prefersReducedMotion(): boolean {
    return !!this.document.defaultView?.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches;
  }

  private applyThemeState(isDark: boolean, persist = true): void {
    this.isDarkMode.set(isDark);
    this.syncDarkDomState(isDark, true);
    if (persist) {
      this.persistPrefs();
    }
  }

  private getRadialGeometry(event: MouseEvent): { x: number; y: number; endRadius: number } {
    const win = this.document.defaultView;
    const vw = win?.innerWidth ?? 1280;
    const vh = win?.innerHeight ?? 720;

    let x = event.clientX;
    let y = event.clientY;

    // Keyboard activation (Enter/Space) fires click with (0, 0); anchor at the trigger's center.
    if (x === 0 && y === 0) {
      const source =
        event.currentTarget instanceof Element
          ? event.currentTarget
          : event.target instanceof Element
            ? event.target
            : null;
      const rect = source?.getBoundingClientRect();
      if (rect && (rect.width > 0 || rect.height > 0)) {
        x = rect.left + rect.width / 2;
        y = rect.top + rect.height / 2;
      } else {
        x = vw / 2;
        y = vh / 2;
      }
    }

    const endRadius = Math.hypot(Math.max(x, vw - x), Math.max(y, vh - y));
    return { x, y, endRadius };
  }

  private runRadialViewTransition(nextDark: boolean, event: MouseEvent): void {
    const { x, y, endRadius } = this.getRadialGeometry(event);
    const docEl = this.document.documentElement;
    if (!docEl) {
      this.applyThemeState(nextDark);
      return;
    }

    const seq = ++this.transitionSeq;
    this.cancelActiveTransitionAnim();

    const isReverse = !nextDark;
    const radius = Math.ceil(endRadius) + 2;
    docEl.style.setProperty('--theme-x', `${x}px`);
    docEl.style.setProperty('--theme-y', `${y}px`);
    docEl.style.setProperty('--theme-r', `${radius}px`);
    docEl.classList.remove('theme-transitioning', 'vt-route-nav');
    docEl.classList.add('theme-transition');
    docEl.classList.toggle('theme-transition-reverse', isReverse);

    const duration =
      this.motionScheme() === 'standard'
        ? RADIAL_DURATION_STANDARD_MS
        : RADIAL_DURATION_EXPRESSIVE_MS;

    const transition = this.document.startViewTransition(() => {
      this.applyThemeState(nextDark, false);
      this.flushDom();
    });

    const startRadialAnim = () => {
      if (this.transitionSeq !== seq) return;
      this.persistPrefs();
      if (typeof docEl.animate !== 'function') return;
      const clipPath = isReverse
        ? [`circle(${radius}px at ${x}px ${y}px)`, `circle(0px at ${x}px ${y}px)`]
        : [`circle(0px at ${x}px ${y}px)`, `circle(${radius}px at ${x}px ${y}px)`];
      try {
        this.activeTransitionAnim = docEl.animate(
          { clipPath },
          {
            duration,
            easing: RADIAL_EASING,
            fill: 'both',
            pseudoElement: isReverse
              ? '::view-transition-old(root)'
              : '::view-transition-new(root)',
          }
        );
      } catch {
        // Safe when runtime does not support WAAPI pseudoElement targeting.
      }
    };

    if (transition?.ready) {
      transition.ready.then(startRadialAnim).catch(() => {
        if (this.transitionSeq === seq) {
          this.persistPrefs();
        }
      });
    } else {
      this.persistPrefs();
    }

    transition?.updateCallbackDone?.catch(() => { });
    transition?.finished
      ?.catch(() => { })
      .finally(() => {
        if (this.transitionSeq === seq) {
          this.cancelActiveTransitionAnim();
          docEl.classList.remove('theme-transition', 'theme-transition-reverse');
        }
      });
  }

  private runCrossfadeViewTransition(nextDark: boolean): void {
    const docEl = this.document.documentElement;
    const seq = ++this.transitionSeq;
    this.cancelActiveTransitionAnim();
    docEl?.classList.remove('theme-transition', 'theme-transition-reverse', 'vt-route-nav');
    docEl?.classList.add('theme-transitioning');

    const transition = this.document.startViewTransition(() => {
      this.applyThemeState(nextDark, false);
      this.flushDom();
    });

    const persistIfLatest = () => {
      if (this.transitionSeq === seq) {
        this.persistPrefs();
      }
    };

    if (transition?.ready) {
      transition.ready.then(persistIfLatest).catch(persistIfLatest);
    } else {
      persistIfLatest();
    }

    transition?.updateCallbackDone?.catch(() => { });
    transition?.finished
      ?.catch(() => { })
      .finally(() => {
        if (this.transitionSeq === seq) {
          docEl?.classList.remove('theme-transitioning');
        }
      });
  }

  private cancelActiveTransitionAnim(): void {
    if (!this.activeTransitionAnim) return;
    try {
      this.activeTransitionAnim.cancel();
    } catch {
      // Safe when animation was already cleared by browser.
    }
    this.activeTransitionAnim = null;
  }

  private flushDom(): void {
    const appRefState = this.appRef as unknown as { _runningTick?: boolean };
    if (appRefState._runningTick) {
      return;
    }
    try {
      this.ngZone.run(() => {
        if (!appRefState._runningTick) {
          this.appRef.tick();
        }
      });
    } catch {
      // Safe when invoked inside an active tick or synchronous test spy.
    }
  }
}
