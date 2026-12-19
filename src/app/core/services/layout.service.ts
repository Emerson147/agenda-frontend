import { DOCUMENT } from '@angular/common';
import { Injectable, computed, effect, inject, signal, untracked } from '@angular/core';
import { readJsonStorage, writeJsonStorage } from '../adapters/storage.helper';
import { SoundProfile } from '../audio/session-sound.util';
import { AdaptiveLayoutService } from '../layout/adaptive-layout.service';
import { PracticantePreferencias } from '../models/practicante.model';
import { TimeFormat } from '../utils/time-format.util';
import { PracticanteProfileService } from './practicante-profile.service';
import {
  ContrastLevel,
  MotionScheme,
  THEME_SEED_PRESETS,
  ThemeColor,
  ThemeSeedPreset,
  ThemeService
} from '../theme/theme.service';

export type NavigationStyle = 'Clásica' | 'Bonita' | 'Dock';
export type { ContrastLevel, MotionScheme, SoundProfile, ThemeColor, ThemeSeedPreset, TimeFormat };
export { THEME_SEED_PRESETS };

interface StoredLayoutPrefs {
  navigationStyle?: NavigationStyle | 'Rail';
  sidebarCollapsed?: boolean;
  focusMinutes?: number;
  shortBreakMinutes?: number;
  longBreakMinutes?: number;
  longBreakInterval?: number;
  chimeEnabled?: boolean;
  soundProfile?: SoundProfile;
  soundVolume?: number;
  desktopNotifications?: boolean;
  showTimerInTitle?: boolean;
  timeFormat?: TimeFormat;
}

const LAYOUT_STORAGE_KEY = 'santuario:layout-prefs';
const VALID_NAVIGATION_STYLES: ReadonlySet<NavigationStyle> = new Set(['Clásica', 'Bonita', 'Dock']);
const VALID_SOUND_PROFILES: ReadonlySet<SoundProfile> = new Set(['bowl', 'orbit', 'crystal', 'drop']);
const VALID_TIME_FORMATS: ReadonlySet<TimeFormat> = new Set(['12h', '24h']);

@Injectable({
  providedIn: 'root'
})
export class LayoutService {
  private readonly document = inject(DOCUMENT);
  private readonly adaptiveLayout = inject(AdaptiveLayoutService);
  private readonly themeService = inject(ThemeService);
  private readonly profileService = inject(PracticanteProfileService);
  private readonly storedPrefs = readJsonStorage<StoredLayoutPrefs>(this.document, LAYOUT_STORAGE_KEY);
  private isApplyingRemote = false;
  private lastAppliedRemotePrefs: PracticantePreferencias | undefined;

  readonly themePresets = this.themeService.presets;
  readonly navigationStyle = signal<NavigationStyle>(this.readInitialNavigationStyle());
  readonly sidebarCollapsed = signal<boolean>(this.readInitialSidebarCollapsed());

  readonly effectiveNavigationStyle = computed<NavigationStyle>(() => {
    if (this.adaptiveLayout.isCompact()) {
      return 'Dock';
    }
    const chosen = this.navigationStyle();
    // On medium tablets, fold floating Bonita text pills into compact collapsed Clásica rail.
    if (this.adaptiveLayout.isMedium() && chosen === 'Bonita') {
      return 'Clásica';
    }
    return chosen;
  });

  readonly isSidebarCollapsed = computed<boolean>(() => {
    if (this.effectiveNavigationStyle() !== 'Clásica') {
      return false;
    }
    // Preserve workspace width on medium tablets by folding Clásica into a compact icon rail.
    if (this.adaptiveLayout.isMedium()) {
      return true;
    }
    return this.sidebarCollapsed();
  });

  readonly canToggleSidebarCollapse = computed<boolean>(
    () => this.effectiveNavigationStyle() === 'Clásica' && !this.adaptiveLayout.isMedium()
  );

  readonly focusMinutes = signal<number>(this.readInitialMinutes(this.storedPrefs?.focusMinutes, 25));
  readonly shortBreakMinutes = signal<number>(this.readInitialMinutes(this.storedPrefs?.shortBreakMinutes, 5));
  readonly longBreakMinutes = signal<number>(this.readInitialMinutes(this.storedPrefs?.longBreakMinutes, 15));
  readonly longBreakInterval = signal<number>(
    this.readInitialInterval(this.storedPrefs?.longBreakInterval, 4)
  );
  readonly chimeEnabled = signal<boolean>(
    typeof this.storedPrefs?.chimeEnabled === 'boolean' ? this.storedPrefs.chimeEnabled : true
  );
  readonly soundProfile = signal<SoundProfile>(this.readInitialSoundProfile());
  readonly soundVolume = signal<number>(this.readInitialVolume(this.storedPrefs?.soundVolume, 70));
  readonly desktopNotifications = signal<boolean>(
    typeof this.storedPrefs?.desktopNotifications === 'boolean'
      ? this.storedPrefs.desktopNotifications
      : false
  );
  readonly showTimerInTitle = signal<boolean>(
    typeof this.storedPrefs?.showTimerInTitle === 'boolean' ? this.storedPrefs.showTimerInTitle : true
  );
  readonly timeFormat = signal<TimeFormat>(this.readInitialTimeFormat());

  readonly marginDp = this.adaptiveLayout.marginDp;
  readonly themeColor = this.themeService.activePreset;
  readonly isDarkMode = this.themeService.isDarkMode;
  readonly contrastLevel = this.themeService.contrastLevel;
  readonly motionScheme = this.themeService.motionScheme;

  constructor() {
    effect(() => {
      const prefs = this.profileService.profile()?.preferencias;
      if (prefs && prefs !== this.lastAppliedRemotePrefs) {
        this.lastAppliedRemotePrefs = prefs;
        untracked(() => this.applyRemotePreferences(prefs));
      }
    });
  }

  applyRemotePreferences(prefs: PracticantePreferencias): void {
    this.isApplyingRemote = true;
    try {
      this.themeService.hydratePreferences({
        preset: prefs.semillaTema,
        isDark: prefs.temaOscuro,
        contrast: prefs.nivelContraste,
        motion: prefs.esquemaMovimiento,
      });
      if (prefs.estiloNavegacion && VALID_NAVIGATION_STYLES.has(prefs.estiloNavegacion as NavigationStyle)) {
        this.navigationStyle.set(prefs.estiloNavegacion as NavigationStyle);
      }
      if (typeof prefs.duracionEnfoqueMin === 'number' && prefs.duracionEnfoqueMin > 0) {
        this.focusMinutes.set(prefs.duracionEnfoqueMin);
      }
      if (typeof prefs.pausaCortaMin === 'number' && prefs.pausaCortaMin > 0) {
        this.shortBreakMinutes.set(prefs.pausaCortaMin);
      }
      if (typeof prefs.pausaLargaMin === 'number' && prefs.pausaLargaMin > 0) {
        this.longBreakMinutes.set(prefs.pausaLargaMin);
      }
      if (
        typeof prefs.intervaloPausaLarga === 'number' &&
        Number.isInteger(prefs.intervaloPausaLarga) &&
        prefs.intervaloPausaLarga >= 2 &&
        prefs.intervaloPausaLarga <= 8
      ) {
        this.longBreakInterval.set(prefs.intervaloPausaLarga);
      }
      if (typeof prefs.sonidoActivo === 'boolean') {
        this.chimeEnabled.set(prefs.sonidoActivo);
      }
      if (prefs.perfilSonido && VALID_SOUND_PROFILES.has(prefs.perfilSonido as SoundProfile)) {
        this.soundProfile.set(prefs.perfilSonido as SoundProfile);
      }
      if (typeof prefs.volumenSonido === 'number' && Number.isFinite(prefs.volumenSonido)) {
        this.soundVolume.set(Math.min(100, Math.max(0, Math.round(prefs.volumenSonido))));
      }
      if (typeof prefs.mostrarRelojPestana === 'boolean') {
        this.showTimerInTitle.set(prefs.mostrarRelojPestana);
      }
      if (prefs.formatoHora && VALID_TIME_FORMATS.has(prefs.formatoHora)) {
        this.timeFormat.set(prefs.formatoHora);
      }
      this.persistPrefs();
    } finally {
      this.isApplyingRemote = false;
    }
  }

  toggleDarkMode(event?: MouseEvent): void {
    const nextDark = !this.isDarkMode();
    this.themeService.setDarkMode(nextDark, event);
    this.syncRemotePref({ temaOscuro: nextDark });
  }

  setDarkMode(isDark: boolean, event?: MouseEvent): void {
    this.themeService.setDarkMode(isDark, event);
    this.syncRemotePref({ temaOscuro: isDark });
  }

  setNavigationStyle(style: NavigationStyle): void {
    this.navigationStyle.set(style);
    this.persistPrefs();
    this.syncRemotePref({ estiloNavegacion: style });
  }

  setSidebarCollapsed(collapsed: boolean): void {
    this.sidebarCollapsed.set(collapsed);
    this.persistPrefs();
  }

  toggleSidebarCollapsed(): void {
    this.sidebarCollapsed.update((prev) => !prev);
    this.persistPrefs();
  }

  setThemeColor(color: ThemeColor): void {
    this.themeService.applySeedPreset(color);
    this.syncRemotePref({ semillaTema: color });
  }

  setContrastLevel(level: ContrastLevel): void {
    this.themeService.setContrastLevel(level);
    this.syncRemotePref({ nivelContraste: level });
  }

  setMotionScheme(scheme: MotionScheme): void {
    this.themeService.setMotionScheme(scheme);
    this.syncRemotePref({ esquemaMovimiento: scheme });
  }

  setFocusMinutes(minutes: number): void {
    if (minutes > 0) {
      this.focusMinutes.set(minutes);
      this.persistPrefs();
      this.syncRemotePref({ duracionEnfoqueMin: minutes });
    }
  }

  setShortBreakMinutes(minutes: number): void {
    if (minutes > 0) {
      this.shortBreakMinutes.set(minutes);
      this.persistPrefs();
      this.syncRemotePref({ pausaCortaMin: minutes });
    }
  }

  setLongBreakMinutes(minutes: number): void {
    if (minutes > 0) {
      this.longBreakMinutes.set(minutes);
      this.persistPrefs();
      this.syncRemotePref({ pausaLargaMin: minutes });
    }
  }

  setLongBreakInterval(blocks: number): void {
    if (Number.isInteger(blocks) && blocks >= 2 && blocks <= 8) {
      this.longBreakInterval.set(blocks);
      this.persistPrefs();
      this.syncRemotePref({ intervaloPausaLarga: blocks });
    }
  }

  setChimeEnabled(enabled: boolean): void {
    this.chimeEnabled.set(enabled);
    this.persistPrefs();
    this.syncRemotePref({ sonidoActivo: enabled });
  }

  setSoundProfile(profile: SoundProfile): void {
    if (VALID_SOUND_PROFILES.has(profile)) {
      this.soundProfile.set(profile);
      this.persistPrefs();
      this.syncRemotePref({ perfilSonido: profile });
    }
  }

  setSoundVolume(volume: number): void {
    if (typeof volume === 'number' && Number.isFinite(volume)) {
      const clamped = Math.min(100, Math.max(0, Math.round(volume)));
      this.soundVolume.set(clamped);
      this.persistPrefs();
      this.syncRemotePref({ volumenSonido: clamped });
    }
  }

  setDesktopNotifications(enabled: boolean): void {
    this.desktopNotifications.set(enabled);
    this.persistPrefs();
  }

  setShowTimerInTitle(enabled: boolean): void {
    this.showTimerInTitle.set(enabled);
    this.persistPrefs();
    this.syncRemotePref({ mostrarRelojPestana: enabled });
  }

  setTimeFormat(format: TimeFormat): void {
    if (VALID_TIME_FORMATS.has(format)) {
      this.timeFormat.set(format);
      this.persistPrefs();
      this.syncRemotePref({ formatoHora: format });
    }
  }

  private syncRemotePref(patch: PracticantePreferencias): void {
    if (this.isApplyingRemote) return;
    this.profileService.syncPreferences(patch);
  }

  private readInitialTimeFormat(): TimeFormat {
    const candidate = this.storedPrefs?.timeFormat;
    return candidate && VALID_TIME_FORMATS.has(candidate) ? candidate : '12h';
  }

  private readInitialNavigationStyle(): NavigationStyle {
    const candidate = this.storedPrefs?.navigationStyle;
    if (candidate === 'Rail') {
      return 'Clásica';
    }
    return candidate && VALID_NAVIGATION_STYLES.has(candidate) ? candidate : 'Dock';
  }

  private readInitialSidebarCollapsed(): boolean {
    if (typeof this.storedPrefs?.sidebarCollapsed === 'boolean') {
      return this.storedPrefs.sidebarCollapsed;
    }
    return this.storedPrefs?.navigationStyle === 'Rail';
  }

  private readInitialSoundProfile(): SoundProfile {
    const candidate = this.storedPrefs?.soundProfile;
    return candidate && VALID_SOUND_PROFILES.has(candidate) ? candidate : 'bowl';
  }

  private readInitialMinutes(value: number | undefined, fallback: number): number {
    return typeof value === 'number' && Number.isFinite(value) && value > 0 ? value : fallback;
  }

  private readInitialInterval(value: number | undefined, fallback: number): number {
    return typeof value === 'number' && Number.isInteger(value) && value >= 2 && value <= 8
      ? value
      : fallback;
  }

  private readInitialVolume(value: number | undefined, fallback: number): number {
    return typeof value === 'number' && Number.isFinite(value)
      ? Math.min(100, Math.max(0, Math.round(value)))
      : fallback;
  }

  private persistPrefs(): void {
    writeJsonStorage<StoredLayoutPrefs>(this.document, LAYOUT_STORAGE_KEY, {
      navigationStyle: this.navigationStyle(),
      sidebarCollapsed: this.sidebarCollapsed(),
      focusMinutes: this.focusMinutes(),
      shortBreakMinutes: this.shortBreakMinutes(),
      longBreakMinutes: this.longBreakMinutes(),
      longBreakInterval: this.longBreakInterval(),
      chimeEnabled: this.chimeEnabled(),
      soundProfile: this.soundProfile(),
      soundVolume: this.soundVolume(),
      desktopNotifications: this.desktopNotifications(),
      showTimerInTitle: this.showTimerInTitle(),
      timeFormat: this.timeFormat(),
    });
  }
}
