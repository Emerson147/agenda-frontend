import { DOCUMENT, NgTemplateOutlet } from '@angular/common';
import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  ElementRef,
  computed,
  effect,
  inject,
  output,
  signal,
  untracked,
  viewChild,
} from '@angular/core';
import { playSessionSound } from '../../../core/audio/session-sound.util';
import { StageOverlayService } from '../../../core/dialog/stage-overlay.service';
import { AdaptiveLayoutService } from '../../../core/layout/adaptive-layout.service';
import { AuthGatewayPort } from '../../../core/ports/auth.gateway';
import { LayoutService, SoundProfile, TimeFormat } from '../../../core/services/layout.service';
import { PracticanteProfileService } from '../../../core/services/practicante-profile.service';
import { PushDeviceSubscription } from '../../../core/ports/push.gateway';
import { PushNotificationService } from '../../../core/services/push-notification.service';
import {
  SettingsCenterService,
  SettingsSection,
} from '../../../core/services/settings-center.service';
import { extractApiErrorMessage } from '../../../core/utils/api-error.util';
import {
  M3ButtonComponent,
  M3ButtonGroupComponent,
  M3ButtonGroupOption,
  M3DialogComponent,
  M3DividerComponent,
  M3SliderComponent,
  M3SwitchComponent,
  M3TextFieldComponent,
} from '../../../shared/ui';
import { SidebarAppearancePanelComponent } from '../layout-sidebar/components/sidebar-appearance-panel.component';

interface SettingsNavEntry {
  readonly id: SettingsSection;
  readonly label: string;
  readonly subtitle: string;
  readonly icon: string;
}

const SETTINGS_SECTIONS: readonly SettingsNavEntry[] = [
  {
    id: 'profile',
    label: 'Perfil',
    subtitle: 'Identidad, zona horaria y seguridad de tu cuenta',
    icon: 'person',
  },
  {
    id: 'pomodoro',
    label: 'Pomodoro',
    subtitle: 'Duración de bloques de enfoque y descansos',
    icon: 'timer',
  },
  {
    id: 'notifications',
    label: 'Notificaciones',
    subtitle: 'Sonidos de sesión, alertas y formato horario',
    icon: 'notifications_active',
  },
  {
    id: 'appearance',
    label: 'Apariencia',
    subtitle: 'Tema, paleta de color, navegación y movimiento',
    icon: 'palette',
  },
];

const PASSWORD_COMPLEXITY_REGEX = /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[^A-Za-z0-9]).{8,}$/;

const CURATED_TIMEZONES: readonly string[] = [
  'America/Lima',
  'America/Bogota',
  'America/Guayaquil',
  'America/Mexico_City',
  'America/Argentina/Buenos_Aires',
  'America/Santiago',
  'America/Montevideo',
  'America/Caracas',
  'America/La_Paz',
  'America/Asuncion',
  'America/Sao_Paulo',
  'America/New_York',
  'America/Chicago',
  'America/Los_Angeles',
  'Europe/Madrid',
  'Europe/London',
  'UTC',
];

function buildTimezoneSuggestions(): readonly string[] {
  const intlAny = Intl as unknown as { supportedValuesOf?: (key: string) => string[] };
  if (typeof intlAny.supportedValuesOf === 'function') {
    try {
      const supported = intlAny.supportedValuesOf('timeZone');
      if (Array.isArray(supported) && supported.length > 0) {
        const merged = new Set<string>([...CURATED_TIMEZONES, ...supported]);
        return Array.from(merged);
      }
    } catch {
      // Fallback to curated list
    }
  }
  return CURATED_TIMEZONES;
}

@Component({
  selector: 'app-settings-center-dialog',
  standalone: true,
  imports: [
    NgTemplateOutlet,
    M3DialogComponent,
    M3DividerComponent,
    M3ButtonComponent,
    M3ButtonGroupComponent,
    M3SliderComponent,
    M3SwitchComponent,
    M3TextFieldComponent,
    SidebarAppearancePanelComponent,
  ],
  templateUrl: './settings-center-dialog.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class SettingsCenterDialogComponent {
  private readonly document = inject(DOCUMENT);
  private readonly destroyRef = inject(DestroyRef);
  private readonly stageOverlay = inject(StageOverlayService);
  private readonly adaptiveLayout = inject(AdaptiveLayoutService);
  private readonly authGateway = inject(AuthGatewayPort, { optional: true });
  readonly settingsCenter = inject(SettingsCenterService);
  readonly profileService = inject(PracticanteProfileService);
  readonly layoutService = inject(LayoutService);
  readonly pushService = inject(PushNotificationService);

  private readonly sectionScrollPane = viewChild<ElementRef<HTMLElement>>('sectionScrollPane');

  readonly logoutRequested = output<void>();

  readonly sections = SETTINGS_SECTIONS;
  readonly timezoneSuggestions = buildTimezoneSuggestions();
  readonly notificationPermission = this.pushService.permission;
  private readonly nowTick = signal<number>(Date.now());

  // Profile form draft state synced on dialog open
  readonly nombreDraft = signal<string>('');
  readonly zonaHorariaDraft = signal<string>('');
  readonly isSavingProfile = signal<boolean>(false);
  readonly profileFeedback = signal<{ tone: 'success' | 'error'; message: string } | null>(null);
  readonly showPasswordForm = signal<boolean>(false);
  readonly currentPasswordDraft = signal<string>('');
  readonly newPasswordDraft = signal<string>('');
  readonly confirmPasswordDraft = signal<string>('');
  readonly isSavingPassword = signal<boolean>(false);
  readonly passwordFeedback = signal<{ tone: 'success' | 'error'; message: string } | null>(null);
  readonly sectionChanged = signal<boolean>(false);

  readonly dialogVtName = computed(() =>
    this.settingsCenter.vtSource() !== null && this.settingsCenter.isOpen()
      ? 'dialog-transform'
      : null
  );

  readonly managedClose = computed(() => this.settingsCenter.vtSource() !== null);

  readonly activeSectionMeta = computed(
    () =>
      this.sections.find((s) => s.id === this.settingsCenter.activeSection()) ?? this.sections[0]
  );

  readonly resolvedDisplayName = computed(
    () => this.profileService.displayName() || 'Practicante'
  );

  readonly profileInitial = computed(() =>
    this.resolvedDisplayName().charAt(0).toUpperCase()
  );

  readonly profileEmail = computed(() => this.profileService.profile()?.email ?? '');

  readonly hasProfileChanges = computed(() => {
    const currentName = this.profileService.displayName();
    const currentTz = this.profileService.zonaHoraria();
    const nextName = this.nombreDraft().trim();
    const nextTz = this.zonaHorariaDraft().trim();
    return (
      nextName.length >= 2 &&
      nextTz.length > 0 &&
      (nextName !== currentName || nextTz !== currentTz)
    );
  });

  readonly isInstantSaveSection = computed(
    () => this.settingsCenter.activeSection() !== 'profile'
  );

  readonly timezoneCityLabel = computed(() => {
    const raw = (this.zonaHorariaDraft().trim() || this.profileService.zonaHoraria()).trim();
    if (!raw) return 'Horario local';
    const segment = raw.split('/').pop() ?? raw;
    return segment.replace(/_/g, ' ');
  });

  readonly timezoneLocalPreview = computed<string | null>(() => {
    const tz = (this.zonaHorariaDraft().trim() || this.profileService.zonaHoraria()).trim();
    if (!tz) return null;
    try {
      const hour12 = this.layoutService.timeFormat() === '12h';
      return new Intl.DateTimeFormat('es-PE', {
        hour: 'numeric',
        minute: '2-digit',
        hour12,
        timeZone: tz,
      }).format(new Date(this.nowTick()));
    } catch {
      return null;
    }
  });

  readonly pomodoroRoundSummary = computed(() => {
    const focus = this.layoutService.focusMinutes();
    const shortBreak = this.layoutService.shortBreakMinutes();
    const longBreak = this.layoutService.longBreakMinutes();
    const interval = this.layoutService.longBreakInterval();
    const totalMinutes = focus * interval + shortBreak * Math.max(0, interval - 1) + longBreak;
    const hours = Math.floor(totalMinutes / 60);
    const mins = totalMinutes % 60;
    const roundDuration =
      hours > 0 ? (mins > 0 ? `${hours}h ${mins}m` : `${hours}h`) : `${mins}m`;
    return {
      cadence: `${focus}m enfoque · ${shortBreak}m pausa · ${longBreak}m cada ${interval} ciclos`,
      roundDuration,
    };
  });

  readonly focusOptions: M3ButtonGroupOption[] = [
    { id: '15', label: '15 m' },
    { id: '25', label: '25 m' },
    { id: '45', label: '45 m' },
    { id: '50', label: '50 m' },
    { id: '60', label: '60 m' },
  ];

  readonly shortBreakOptions: M3ButtonGroupOption[] = [
    { id: '5', label: '5 m' },
    { id: '10', label: '10 m' },
    { id: '15', label: '15 m' },
  ];

  readonly longBreakOptions: M3ButtonGroupOption[] = [
    { id: '15', label: '15 m' },
    { id: '20', label: '20 m' },
    { id: '30', label: '30 m' },
  ];

  readonly longBreakIntervalOptions: M3ButtonGroupOption[] = [
    { id: '3', label: '3 ciclos' },
    { id: '4', label: '4 ciclos' },
    { id: '5', label: '5 ciclos' },
  ];

  readonly soundProfileOptions: M3ButtonGroupOption[] = [
    { id: 'bowl', label: 'Cuenco' },
    { id: 'orbit', label: 'Órbita' },
    { id: 'crystal', label: 'Cristal' },
    { id: 'drop', label: 'Gota' },
  ];

  readonly timeFormatOptions: M3ButtonGroupOption[] = [
    { id: '12h', label: '12h (AM/PM)' },
    { id: '24h', label: '24 horas' },
  ];

  constructor() {
    this.settingsCenter.registerHost();
    this.destroyRef.onDestroy(() => this.settingsCenter.unregisterHost());

    effect(() => {
      if (this.settingsCenter.isOpen()) {
        untracked(() => {
          this.sectionChanged.set(false);
          this.nowTick.set(Date.now());
          this.resetSectionScroll();
          this.pushService.refreshPermission();
          void this.pushService.loadDevices();
          this.syncProfileDraft();
        });
      }
    });
  }

  syncProfileDraft(): void {
    this.nombreDraft.set(this.profileService.displayName());
    this.zonaHorariaDraft.set(this.profileService.zonaHoraria());
    this.profileFeedback.set(null);
    this.showPasswordForm.set(false);
    this.currentPasswordDraft.set('');
    this.newPasswordDraft.set('');
    this.confirmPasswordDraft.set('');
    this.passwordFeedback.set(null);
  }

  togglePasswordForm(): void {
    this.showPasswordForm.update((v) => !v);
    this.passwordFeedback.set(null);
  }

  savePassword(): void {
    const passwordActual = this.currentPasswordDraft();
    const passwordNueva = this.newPasswordDraft();
    const confirm = this.confirmPasswordDraft();

    if (!passwordActual.trim() || !passwordNueva.trim()) {
      this.passwordFeedback.set({
        tone: 'error',
        message: 'Completa la contraseña actual y la nueva contraseña.',
      });
      return;
    }
    if (!PASSWORD_COMPLEXITY_REGEX.test(passwordNueva)) {
      this.passwordFeedback.set({
        tone: 'error',
        message:
          'La nueva contraseña debe tener al menos 8 caracteres con mayúscula, minúscula, número y símbolo.',
      });
      return;
    }
    if (passwordNueva !== confirm) {
      this.passwordFeedback.set({
        tone: 'error',
        message: 'La confirmación no coincide con la nueva contraseña.',
      });
      return;
    }
    if (!this.authGateway || typeof this.authGateway.changePassword !== 'function') {
      return;
    }

    this.isSavingPassword.set(true);
    this.passwordFeedback.set(null);

    this.authGateway.changePassword({ passwordActual, passwordNueva }).subscribe({
      next: (res) => {
        if (res?.practicante) {
          this.profileService.setProfile(res.practicante);
        }
        this.isSavingPassword.set(false);
        this.currentPasswordDraft.set('');
        this.newPasswordDraft.set('');
        this.confirmPasswordDraft.set('');
        this.passwordFeedback.set({
          tone: 'success',
          message: 'Contraseña actualizada correctamente.',
        });
      },
      error: (err) => {
        this.isSavingPassword.set(false);
        this.passwordFeedback.set({
          tone: 'error',
          message: extractApiErrorMessage(err, 'No se pudo actualizar la contraseña.'),
        });
      },
    });
  }

  describePushDevice(device: PushDeviceSubscription): string {
    const ua = device.userAgent ?? '';
    const browser = /Edg\//.test(ua)
      ? 'Edge'
      : /Firefox\//.test(ua)
        ? 'Firefox'
        : /Chrome\//.test(ua)
          ? 'Chrome'
          : /Safari\//.test(ua)
            ? 'Safari'
            : 'Navegador';
    const os = /Android/i.test(ua)
      ? 'Android'
      : /iPhone|iPad/i.test(ua)
        ? 'iOS'
        : /Windows/i.test(ua)
          ? 'Windows'
          : /Mac OS X/i.test(ua)
            ? 'macOS'
            : /Linux/i.test(ua)
              ? 'Linux'
              : device.endpointHost || 'Dispositivo';
    return `${browser} · ${os}`;
  }

  async onRevokePushDevice(id: string): Promise<void> {
    await this.pushService.revokeDevice(id);
  }

  selectSection(section: SettingsSection): void {
    const current = this.settingsCenter.activeSection();
    if (section === current) {
      return;
    }

    const prevIndex = this.sections.findIndex((s) => s.id === current);
    const nextIndex = this.sections.findIndex((s) => s.id === section);
    const isHorizontalTabsViewport = this.adaptiveLayout.windowWidth() < 768;

    if (isHorizontalTabsViewport) {
      this.sectionChanged.set(false);
      const direction = nextIndex >= prevIndex ? 'forward' : 'backward';
      this.stageOverlay.runPeerSlide(
        direction,
        () => {
          this.settingsCenter.selectSection(section);
          this.resetSectionScroll();
        },
        this.sectionScrollPane()?.nativeElement
      );
      return;
    }

    this.sectionChanged.set(true);
    this.settingsCenter.selectSection(section);
    this.resetSectionScroll();
  }

  private resetSectionScroll(): void {
    const pane = this.sectionScrollPane()?.nativeElement;
    if (pane) {
      pane.scrollTop = 0;
    }
  }

  onDialogOpenChange(open: boolean): void {
    if (!open) {
      this.settingsCenter.close();
    }
  }

  closeDialog(): void {
    this.settingsCenter.close();
  }

  detectDeviceTimezone(): void {
    try {
      const detected = Intl.DateTimeFormat().resolvedOptions().timeZone;
      if (detected) {
        this.zonaHorariaDraft.set(detected);
        this.profileFeedback.set(null);
      }
    } catch {
      this.profileFeedback.set({
        tone: 'error',
        message: 'No se pudo detectar la zona horaria del navegador.',
      });
    }
  }

  saveProfile(): void {
    const nombre = this.nombreDraft().trim();
    const zonaHoraria = this.zonaHorariaDraft().trim();
    if (nombre.length < 2) {
      this.profileFeedback.set({
        tone: 'error',
        message: 'Ingresa un nombre de al menos 2 caracteres.',
      });
      return;
    }
    if (!zonaHoraria) {
      this.profileFeedback.set({
        tone: 'error',
        message: 'Selecciona una zona horaria IANA válida (ej. America/Lima).',
      });
      return;
    }

    this.isSavingProfile.set(true);
    this.profileFeedback.set(null);

    this.profileService.updateProfile({ nombre, zonaHoraria }).subscribe({
      next: (updated) => {
        this.nombreDraft.set(updated.nombre);
        this.zonaHorariaDraft.set(updated.zonaHoraria ?? zonaHoraria);
        this.isSavingProfile.set(false);
        this.profileFeedback.set({
          tone: 'success',
          message: 'Perfil actualizado correctamente.',
        });
      },
      error: (err) => {
        this.isSavingProfile.set(false);
        this.profileFeedback.set({
          tone: 'error',
          message: extractApiErrorMessage(
            err,
            this.profileService.error() ||
              'No se pudo actualizar el perfil. Verifica la zona horaria.'
          ),
        });
      },
    });
  }

  onDurationChange(kind: 'focus' | 'short' | 'long', ids: string[]): void {
    const minutes = Number(ids[0]);
    if (!Number.isFinite(minutes) || minutes <= 0) {
      return;
    }
    if (kind === 'focus') {
      this.layoutService.setFocusMinutes(minutes);
    } else if (kind === 'short') {
      this.layoutService.setShortBreakMinutes(minutes);
    } else {
      this.layoutService.setLongBreakMinutes(minutes);
    }
  }

  onLongBreakIntervalChange(ids: string[]): void {
    const blocks = Number(ids[0]);
    if (Number.isInteger(blocks)) {
      this.layoutService.setLongBreakInterval(blocks);
    }
  }

  onSoundProfileChange(ids: string[]): void {
    const profile = ids[0] as SoundProfile | undefined;
    if (!profile) return;
    this.layoutService.setSoundProfile(profile);
    this.previewSound('focus_start');
  }

  previewSound(cue: 'focus_start' | 'focus_complete' = 'focus_complete'): void {
    playSessionSound(this.document.defaultView, cue, {
      profile: this.layoutService.soundProfile(),
      volume: this.layoutService.soundVolume(),
    });
  }

  onTimeFormatChange(ids: string[]): void {
    const chosen = ids[0] as TimeFormat | undefined;
    if (chosen) {
      this.layoutService.setTimeFormat(chosen);
    }
  }

  async onDesktopNotificationsToggle(enabled: boolean): Promise<void> {
    if (!enabled) {
      await this.pushService.disableNotifications();
      return;
    }
    await this.pushService.enableNotifications();
  }

  async onSendTestNotification(): Promise<void> {
    await this.pushService.sendTestNotification();
  }

  onLogout(): void {
    this.settingsCenter.isOpen.set(false);
    this.settingsCenter.vtSource.set(null);
    if (this.authGateway) {
      this.logoutRequested.emit();
    }
  }

  getNavItemClass(active: boolean): string {
    const base =
      'state-layer focus-ring-m3 shrink-0 flex items-center gap-1.5 md:gap-2.5 px-2.5 py-1.5 md:px-3.5 md:py-2.5 text-[12.5px] md:text-[14px] transition-[background-color,color,border-radius] duration-m3-short4 ease-m3-spring-fast-spatial cursor-pointer select-none whitespace-nowrap';
    if (active) {
      return `${base} rounded-full bg-sec-box text-on-sec-box font-semibold`;
    }
    return `${base} rounded-m3-lg hover:rounded-full text-muted hover:text-main hover:bg-surface-high font-medium`;
  }
}
