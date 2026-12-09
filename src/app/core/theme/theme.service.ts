import { DOCUMENT } from '@angular/common';
import { inject, Injectable, signal } from '@angular/core';

export type ContrastLevel = 'standard' | 'medium' | 'high';
export type MotionScheme = 'expressive' | 'standard';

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
    previewBg: 'linear-gradient(135deg, oklch(92% 0.015 75), oklch(48% 0.052 153))',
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
    previewBg: 'linear-gradient(135deg, oklch(34% 0.012 260), oklch(18% 0.012 260))',
  },
  {
    id: 'matcha',
    label: 'Matcha Ceremonial',
    seedHue: 150,
    seedChroma: 0.048,
    secondaryHue: 95,
    secondaryChroma: 0.032,
    tertiaryHue: 65,
    tertiaryChroma: 0.045,
    previewBg: 'linear-gradient(135deg, oklch(76% 0.048 150), oklch(48% 0.052 150))',
  },
  {
    id: 'forest',
    label: 'Bosque Musgo',
    seedHue: 138,
    seedChroma: 0.055,
    secondaryHue: 80,
    secondaryChroma: 0.028,
    tertiaryHue: 45,
    tertiaryChroma: 0.052,
    previewBg: 'linear-gradient(135deg, oklch(68% 0.055 138), oklch(42% 0.055 138))',
  },
  {
    id: 'ocean',
    label: 'Bruma Oceánica',
    seedHue: 215,
    seedChroma: 0.045,
    secondaryHue: 190,
    secondaryChroma: 0.03,
    tertiaryHue: 150,
    tertiaryChroma: 0.05,
    previewBg: 'linear-gradient(135deg, oklch(74% 0.045 215), oklch(48% 0.05 215))',
  },
  {
    id: 'indigo',
    label: 'Tinta Sumi',
    seedHue: 258,
    seedChroma: 0.05,
    secondaryHue: 230,
    secondaryChroma: 0.032,
    tertiaryHue: 162,
    tertiaryChroma: 0.048,
    previewBg: 'linear-gradient(135deg, oklch(72% 0.05 258), oklch(44% 0.055 258))',
  },
  {
    id: 'terracotta',
    label: 'Arcilla Kintsugi',
    seedHue: 46,
    seedChroma: 0.055,
    secondaryHue: 72,
    secondaryChroma: 0.03,
    tertiaryHue: 154,
    tertiaryChroma: 0.05,
    previewBg: 'linear-gradient(135deg, oklch(74% 0.055 46), oklch(50% 0.06 46))',
  },
  {
    id: 'amber',
    label: 'Ámbar Tibio',
    seedHue: 80,
    seedChroma: 0.052,
    secondaryHue: 52,
    secondaryChroma: 0.032,
    tertiaryHue: 155,
    tertiaryChroma: 0.048,
    previewBg: 'linear-gradient(135deg, oklch(80% 0.052 80), oklch(56% 0.058 80))',
  },
  {
    id: 'plum',
    label: 'Ciruela Serena',
    seedHue: 315,
    seedChroma: 0.044,
    secondaryHue: 280,
    secondaryChroma: 0.028,
    tertiaryHue: 160,
    tertiaryChroma: 0.046,
    previewBg: 'linear-gradient(135deg, oklch(74% 0.044 315), oklch(48% 0.048 315))',
  },
  {
    id: 'sakura',
    label: 'Sakura Tenue',
    seedHue: 352,
    seedChroma: 0.048,
    secondaryHue: 30,
    secondaryChroma: 0.028,
    tertiaryHue: 155,
    tertiaryChroma: 0.048,
    previewBg: 'linear-gradient(135deg, oklch(78% 0.048 352), oklch(54% 0.052 352))',
  },
];

@Injectable({
  providedIn: 'root'
})
export class ThemeService {
  private readonly document = inject(DOCUMENT);

  readonly presets = THEME_SEED_PRESETS;
  readonly activePreset = signal<ThemeColor>('zen');
  readonly isDarkMode = signal<boolean>(this.readInitialDarkState());
  readonly currentHue = signal<number>(75);
  readonly seedChroma = signal<number>(0.015);
  readonly contrastLevel = signal<ContrastLevel>('standard');
  readonly motionScheme = signal<MotionScheme>(this.readInitialMotionScheme());

  constructor() {
    this.applySeedPreset(this.activePreset());
  }

  applySeedPreset(id: ThemeColor): void {
    const preset = this.presets.find(p => p.id === id);
    if (!preset) return;

    this.activePreset.set(id);
    this.currentHue.set(preset.seedHue);
    this.seedChroma.set(preset.seedChroma);

    const rootStyle = this.document.documentElement?.style;
    if (!rootStyle) return;
    rootStyle.setProperty('--seed-hue', String(preset.seedHue));
    rootStyle.setProperty('--seed-chroma', String(preset.seedChroma));
    rootStyle.setProperty('--secondary-hue', String(preset.secondaryHue));
    rootStyle.setProperty('--secondary-chroma', String(preset.secondaryChroma));
    rootStyle.setProperty('--tertiary-hue', String(preset.tertiaryHue));
    rootStyle.setProperty('--tertiary-chroma', String(preset.tertiaryChroma));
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
    const root = this.document.documentElement;
    if (!root) return;
    if (level === 'standard') {
      root.removeAttribute('data-contrast');
    } else {
      root.setAttribute('data-contrast', level);
    }
  }

  setMotionScheme(scheme: MotionScheme): void {
    this.motionScheme.set(scheme);
    const root = this.document.documentElement;
    if (!root) return;
    if (scheme === 'standard') {
      root.setAttribute('data-motion-scheme', 'standard');
    } else {
      root.removeAttribute('data-motion-scheme');
    }
  }

  toggleThemeMode(event?: MouseEvent): void {
    this.setDarkMode(!this.isDarkMode(), event);
  }

  setDarkMode(nextDark: boolean, event?: MouseEvent): void {
    if (this.isDarkMode() === nextDark) return;
    if (this.prefersReducedMotion()) {
      this.applyThemeState(nextDark);
      return;
    }
    if (this.hasViewTransitions()) {
      if (event) {
        this.runRadialViewTransition(nextDark, event);
      } else {
        this.runCrossfadeViewTransition(nextDark);
      }
      return;
    }
    if (event) {
      this.runRippleThemeTransition(nextDark, event);
      return;
    }
    this.applyThemeState(nextDark);
  }

  hasViewTransitions(): boolean {
    return typeof (this.document as unknown as { startViewTransition?: unknown }).startViewTransition === 'function';
  }

  private readInitialDarkState(): boolean {
    const root = this.document.documentElement;
    if (!root) return false;
    return root.classList.contains('dark') || root.getAttribute('data-theme') === 'dark';
  }

  private readInitialMotionScheme(): MotionScheme {
    const root = this.document.documentElement;
    if (!root) return 'standard';
    return root.getAttribute('data-motion-scheme') === 'standard' ? 'standard' : 'expressive';
  }

  private prefersReducedMotion(): boolean {
    return !!this.document.defaultView?.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches;
  }

  private applyThemeState(isDark: boolean): void {
    this.isDarkMode.set(isDark);
    const root = this.document.documentElement;
    if (!root) return;
    root.classList.toggle('dark', isDark);
    if (isDark) {
      root.setAttribute('data-theme', 'dark');
    } else {
      root.removeAttribute('data-theme');
    }
  }

  private getRadialGeometry(event: MouseEvent): { x: number; y: number; endRadius: number } {
    const { clientX: x, clientY: y } = event;
    const win = this.document.defaultView;
    const vw = win?.innerWidth ?? 1280;
    const vh = win?.innerHeight ?? 720;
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

    docEl.style.setProperty('--theme-x', `${x}px`);
    docEl.style.setProperty('--theme-y', `${y}px`);
    docEl.style.setProperty('--theme-r', `${endRadius}px`);
    docEl.classList.add('theme-transition');

    const doc = this.document as unknown as {
      startViewTransition: (cb: () => void) => {
        ready?: Promise<unknown>;
        finished?: Promise<unknown>;
      };
    };
    const transition = doc.startViewTransition(() => {
      this.applyThemeState(nextDark);
    });

    transition?.ready?.catch(() => {});
    transition?.finished
      ?.finally(() => {
        docEl.classList.remove('theme-transition');
      })
      .catch(() => {});
  }

  private runCrossfadeViewTransition(nextDark: boolean): void {
    const docEl = this.document.documentElement;
    docEl?.classList.add('theme-transitioning');

    const doc = this.document as unknown as {
      startViewTransition: (cb: () => void) => {
        ready?: Promise<unknown>;
        finished?: Promise<unknown>;
      };
    };
    const transition = doc.startViewTransition(() => {
      this.applyThemeState(nextDark);
    });

    transition?.ready?.catch(() => {});
    transition?.finished
      ?.finally(() => {
        docEl?.classList.remove('theme-transitioning');
      })
      .catch(() => {});
  }

  private runRippleThemeTransition(nextDark: boolean, event: MouseEvent): void {
    const ripple = this.document.createElement('div');
    if (typeof ripple.animate !== 'function') {
      this.applyThemeState(nextDark);
      return;
    }

    const { x, y, endRadius } = this.getRadialGeometry(event);
    ripple.className = 'fixed inset-0 pointer-events-none z-[9999]';

    this.applyThemeState(nextDark);
    ripple.style.backgroundColor = 'var(--md-sys-color-surface)';
    this.document.body.appendChild(ripple);

    const anim = ripple.animate(
      [
        { clipPath: `circle(0px at ${x}px ${y}px)` },
        { clipPath: `circle(${endRadius}px at ${x}px ${y}px)` }
      ],
      { duration: 450, easing: 'cubic-bezier(0.2, 0, 0, 1)' }
    );
    anim.onfinish = () => ripple.remove();
  }
}
