import { DOCUMENT } from '@angular/common';
import { ChangeDetectionStrategy, Component, DestroyRef, computed, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { Router, RouterOutlet } from '@angular/router';
import { playSessionSound } from '../core/audio/session-sound.util';
import { StageOverlayService } from '../core/dialog/stage-overlay.service';
import { AgendaItem } from '../core/models/agenda.model';
import { AuthGatewayPort } from '../core/ports/auth.gateway';
import { AgendaAlarmService } from '../core/services/agenda-alarm.service';
import { AgendaService } from '../core/services/agenda.service';
import { LayoutService, SoundProfile, TimeFormat } from '../core/services/layout.service';
import { PracticanteProfileService } from '../core/services/practicante-profile.service';
import { PushNotificationService } from '../core/services/push-notification.service';
import { TareaEnfoqueService } from '../core/services/tarea-enfoque.service';
import { formatTimeDisplay } from '../core/utils/time-format.util';
import {
  M3ButtonComponent,
  M3ButtonGroupComponent,
  M3ButtonGroupOption,
  M3DialogComponent,
  M3DividerComponent,
  M3SliderComponent,
  M3SwitchComponent,
} from '../shared/ui';
import { LayoutSidebarComponent } from './components/layout-sidebar/layout-sidebar.component';

@Component({
  selector: 'app-main-layout',
  standalone: true,
  imports: [
    RouterOutlet,
    LayoutSidebarComponent,
    M3DialogComponent,
    M3DividerComponent,
    M3ButtonComponent,
    M3ButtonGroupComponent,
    M3SliderComponent,
    M3SwitchComponent,
  ],
  templateUrl: './main-layout.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
  styles: [
    `
      :host {
        display: block;
      }
    `
  ]
})
export class MainLayoutComponent {
  private readonly document = inject(DOCUMENT);
  private readonly destroyRef = inject(DestroyRef);
  private readonly router = inject(Router);
  private readonly authGateway = inject(AuthGatewayPort, { optional: true });
  private readonly profileService = inject(PracticanteProfileService);
  private readonly agendaService = inject(AgendaService);
  private readonly tareaService = inject(TareaEnfoqueService);
  public readonly pushService = inject(PushNotificationService);
  public readonly agendaAlarm = inject(AgendaAlarmService);
  public readonly layoutService = inject(LayoutService);
  public readonly stageOverlay = inject(StageOverlayService);

  readonly isSettingsOpen = signal<boolean>(false);
  readonly notificationPermission = this.pushService.permission;

  constructor() {
    if (this.authGateway?.isAuthenticated()) {
      this.profileService
        .loadProfile()
        .pipe(takeUntilDestroyed(this.destroyRef))
        .subscribe();
      this.agendaService
        .loadTodayAgenda()
        .pipe(takeUntilDestroyed(this.destroyRef))
        .subscribe();
      this.agendaAlarm.start();
      this.destroyRef.onDestroy(() => this.agendaAlarm.stop());
    }
  }

  readonly isDockMode = computed(
    () => this.layoutService.effectiveNavigationStyle() === 'Dock'
  );

  readonly mainPaddingClass = computed(() => {
    const style = this.layoutService.effectiveNavigationStyle();
    if (style === 'Bonita') {
      return 'ps-68';
    }
    if (style === 'Clásica') {
      return 'ps-64';
    }
    if (style === 'Rail') {
      return 'ps-24';
    }
    return 'ps-0';
  });

  readonly focusOptions: M3ButtonGroupOption[] = [
    { id: '25', label: '25 m' },
    { id: '45', label: '45 m' },
    { id: '50', label: '50 m' },
  ];

  readonly shortBreakOptions: M3ButtonGroupOption[] = [
    { id: '5', label: '5 m' },
    { id: '10', label: '10 m' },
  ];

  readonly longBreakOptions: M3ButtonGroupOption[] = [
    { id: '15', label: '15 m' },
    { id: '20', label: '20 m' },
  ];

  readonly longBreakIntervalOptions: M3ButtonGroupOption[] = [
    { id: '3', label: '3' },
    { id: '4', label: '4' },
    { id: '5', label: '5' },
  ];

  readonly soundProfileOptions: M3ButtonGroupOption[] = [
    { id: 'bowl', label: 'Cuenco' },
    { id: 'orbit', label: 'Órbita' },
    { id: 'crystal', label: 'Cristal' },
    { id: 'drop', label: 'Gota zen' },
  ];

  readonly timeFormatOptions: M3ButtonGroupOption[] = [
    { id: '12h', label: '12h (AM/PM)' },
    { id: '24h', label: '24 horas' },
  ];

  formatAlarmTime(hhmm: string | null | undefined): string {
    return formatTimeDisplay(hhmm, this.layoutService.timeFormat());
  }

  onTimeFormatChange(ids: string[]): void {
    const chosen = ids[0] as TimeFormat | undefined;
    if (chosen) {
      this.layoutService.setTimeFormat(chosen);
    }
  }

  openSettings(): void {
    this.pushService.refreshPermission();
    this.isSettingsOpen.set(true);
  }

  toggleSettings(): void {
    this.isSettingsOpen.update((v) => !v);
  }

  skipToMain(event: Event): void {
    event.preventDefault();
    this.document.getElementById('route-stage')?.focus();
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

  onAlarmPrimaryAction(item: AgendaItem): void {
    this.agendaAlarm.dismissAlarm();
    if (item.tipo === 'ENFOQUE') {
      const matched = this.tareaService.tareas().find((t) => t.id === item.itemId);
      if (matched) {
        this.tareaService.seleccionarTarea(matched);
      } else {
        this.tareaService.seleccionarTarea({
          id: item.itemId,
          titulo: item.titulo,
          pomodorosEstimados: item.pomodorosEstimados ?? 2,
          pomodorosCompletados: item.pomodorosCompletados ?? 0,
          completada: false,
        });
      }
      void this.router.navigate(['/sanctuary']);
      return;
    }

    if (item.tipo === 'RUTINA') {
      this.agendaService.markRutinaSeries(item.itemId).subscribe({ error: () => {} });
      return;
    }

    this.agendaService.completeRecordatorio(item.itemId).subscribe({ error: () => {} });
  }
}
