import { Injectable, computed, inject, signal } from '@angular/core';
import { AdaptiveLayoutService } from '../layout/adaptive-layout.service';
import {
  ContrastLevel,
  MotionScheme,
  THEME_SEED_PRESETS,
  ThemeColor,
  ThemeSeedPreset,
  ThemeService
} from '../theme/theme.service';

export type NavigationStyle = 'Clásica' | 'Bonita' | 'Dock' | 'Guapa' | 'Tasks' | 'Melon' | 'Tunnel';
export type { ContrastLevel, MotionScheme, ThemeColor, ThemeSeedPreset };
export { THEME_SEED_PRESETS };

@Injectable({
  providedIn: 'root'
})
export class LayoutService {
  private readonly adaptiveLayout = inject(AdaptiveLayoutService);
  private readonly themeService = inject(ThemeService);

  readonly themePresets = this.themeService.presets;
  navigationStyle = signal<NavigationStyle>('Dock');
  readonly effectiveNavigationStyle = computed<NavigationStyle>(() =>
    this.adaptiveLayout.isCompact() ? 'Dock' : this.navigationStyle()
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
}
