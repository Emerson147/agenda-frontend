import { DOCUMENT } from '@angular/common';
import { Injectable, computed, inject, signal } from '@angular/core';
import { readJsonStorage, writeJsonStorage } from '../adapters/storage.helper';
import { AdaptiveLayoutService } from '../layout/adaptive-layout.service';
import {
  ContrastLevel,
  MotionScheme,
  THEME_SEED_PRESETS,
  ThemeColor,
  ThemeSeedPreset,
  ThemeService
} from '../theme/theme.service';

export type NavigationStyle = 'Clásica' | 'Bonita' | 'Dock' | 'Rail';
export type { ContrastLevel, MotionScheme, ThemeColor, ThemeSeedPreset };
export { THEME_SEED_PRESETS };

interface StoredLayoutPrefs {
  navigationStyle?: NavigationStyle;
  focusMinutes?: number;
  shortBreakMinutes?: number;
  longBreakMinutes?: number;
  chimeEnabled?: boolean;
}

const LAYOUT_STORAGE_KEY = 'santuario:layout-prefs';
const VALID_NAVIGATION_STYLES: ReadonlySet<NavigationStyle> = new Set(['Clásica', 'Bonita', 'Dock', 'Rail']);

@Injectable({
  providedIn: 'root'
})
export class LayoutService {
  private readonly document = inject(DOCUMENT);
  private readonly adaptiveLayout = inject(AdaptiveLayoutService);
  private readonly themeService = inject(ThemeService);
  private readonly storedPrefs = readJsonStorage<StoredLayoutPrefs>(this.document, LAYOUT_STORAGE_KEY);

  readonly themePresets = this.themeService.presets;
  readonly navigationStyle = signal<NavigationStyle>(this.readInitialNavigationStyle());
  readonly effectiveNavigationStyle = computed<NavigationStyle>(() => {
    if (this.adaptiveLayout.isCompact()) {
      return 'Dock';
    }
    const chosen = this.navigationStyle();
    // Preserve workspace width on medium tablets by folding wide drawers into Rail.
    if (this.adaptiveLayout.isMedium() && (chosen === 'Clásica' || chosen === 'Bonita')) {
      return 'Rail';
    }
    return chosen;
  });

  readonly focusMinutes = signal<number>(this.readInitialMinutes(this.storedPrefs?.focusMinutes, 25));
  readonly shortBreakMinutes = signal<number>(this.readInitialMinutes(this.storedPrefs?.shortBreakMinutes, 5));
  readonly longBreakMinutes = signal<number>(this.readInitialMinutes(this.storedPrefs?.longBreakMinutes, 15));
  readonly chimeEnabled = signal<boolean>(
    typeof this.storedPrefs?.chimeEnabled === 'boolean' ? this.storedPrefs.chimeEnabled : true
  );

  readonly marginDp = this.adaptiveLayout.marginDp;
  readonly themeColor = this.themeService.activePreset;
  readonly isDarkMode = this.themeService.isDarkMode;
  readonly contrastLevel = this.themeService.contrastLevel;
  readonly motionScheme = this.themeService.motionScheme;

  toggleDarkMode(event?: MouseEvent): void {
    this.themeService.toggleThemeMode(event);
  }

  setDarkMode(isDark: boolean, event?: MouseEvent): void {
    this.themeService.setDarkMode(isDark, event);
  }

  setNavigationStyle(style: NavigationStyle): void {
    this.navigationStyle.set(style);
    this.persistPrefs();
  }

  setThemeColor(color: ThemeColor): void {
    this.themeService.applySeedPreset(color);
  }

  setContrastLevel(level: ContrastLevel): void {
    this.themeService.setContrastLevel(level);
  }

  setMotionScheme(scheme: MotionScheme): void {
    this.themeService.setMotionScheme(scheme);
  }

  setFocusMinutes(minutes: number): void {
    if (minutes > 0) {
      this.focusMinutes.set(minutes);
      this.persistPrefs();
    }
  }

  setShortBreakMinutes(minutes: number): void {
    if (minutes > 0) {
      this.shortBreakMinutes.set(minutes);
      this.persistPrefs();
    }
  }

  setLongBreakMinutes(minutes: number): void {
    if (minutes > 0) {
      this.longBreakMinutes.set(minutes);
      this.persistPrefs();
    }
  }

  setChimeEnabled(enabled: boolean): void {
    this.chimeEnabled.set(enabled);
    this.persistPrefs();
  }

  private readInitialNavigationStyle(): NavigationStyle {
    const candidate = this.storedPrefs?.navigationStyle;
    return candidate && VALID_NAVIGATION_STYLES.has(candidate) ? candidate : 'Dock';
  }

  private readInitialMinutes(value: number | undefined, fallback: number): number {
    return typeof value === 'number' && Number.isFinite(value) && value > 0 ? value : fallback;
  }

  private persistPrefs(): void {
    writeJsonStorage<StoredLayoutPrefs>(this.document, LAYOUT_STORAGE_KEY, {
      navigationStyle: this.navigationStyle(),
      focusMinutes: this.focusMinutes(),
      shortBreakMinutes: this.shortBreakMinutes(),
      longBreakMinutes: this.longBreakMinutes(),
      chimeEnabled: this.chimeEnabled(),
    });
  }
}
