import { DOCUMENT } from '@angular/common';
import { ChangeDetectionStrategy, Component, DestroyRef, computed, inject } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { Router, RouterOutlet } from '@angular/router';
import { StageOverlayService } from '../core/dialog/stage-overlay.service';
import { AgendaItem } from '../core/models/agenda.model';
import { AuthGatewayPort } from '../core/ports/auth.gateway';
import { AgendaAlarmService } from '../core/services/agenda-alarm.service';
import { AgendaService } from '../core/services/agenda.service';
import { LayoutService } from '../core/services/layout.service';
import { PracticanteProfileService } from '../core/services/practicante-profile.service';
import {
  SettingsCenterService,
  SettingsSection,
} from '../core/services/settings-center.service';
import { TareaEnfoqueService } from '../core/services/tarea-enfoque.service';
import { formatTimeDisplay } from '../core/utils/time-format.util';
import { M3ButtonComponent } from '../shared/ui';
import { LayoutSidebarComponent } from './components/layout-sidebar/layout-sidebar.component';
import { SettingsCenterDialogComponent } from './components/settings-center-dialog/settings-center-dialog.component';

@Component({
  selector: 'app-main-layout',
  standalone: true,
  imports: [
    RouterOutlet,
    LayoutSidebarComponent,
    SettingsCenterDialogComponent,
    M3ButtonComponent,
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
  public readonly settingsCenter = inject(SettingsCenterService);
  public readonly agendaAlarm = inject(AgendaAlarmService);
  public readonly layoutService = inject(LayoutService);
  public readonly stageOverlay = inject(StageOverlayService);

  readonly isSettingsOpen = this.settingsCenter.isOpen;

  constructor() {
    if (this.authGateway?.isAuthenticated()) {
      this.profileService
        .ensureLoaded()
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

  readonly isFramedCanvas = computed(
    () => this.layoutService.effectiveNavigationStyle() === 'Clásica'
  );

  readonly outerShellClass = computed(() => {
    const bg = this.isFramedCanvas() ? 'bg-surface-low' : 'bg-surface';
    return `h-dvh overflow-hidden w-full ${bg} font-sans text-main selection:bg-primary/20 relative flex flex-col transition-colors duration-m3-medium2 ease-m3-emphasized`;
  });

  readonly mainPaddingClass = computed(() => {
    const style = this.layoutService.effectiveNavigationStyle();
    const collapsed = this.layoutService.isSidebarCollapsed();
    if (style === 'Bonita') {
      return 'ps-44';
    }
    if (style === 'Clásica') {
      return collapsed ? 'ps-[76px]' : 'ps-64';
    }
    return 'ps-0';
  });

  readonly mainFrameInsetClass = computed(() =>
    this.isFramedCanvas() ? 'py-2.5 pe-2.5' : ''
  );

  readonly stageFrameClass = computed(() => {
    if (!this.isFramedCanvas()) {
      return 'flex-1 min-h-0 w-full h-full relative bg-surface';
    }
    return 'flex-1 min-h-0 w-full h-full relative rounded-[24px] overflow-hidden bg-surface border border-outline-sub/45 transition-[border-radius] duration-m3-medium2 ease-m3-emphasized';
  });

  readonly routeStageClass = computed(() => {
    const base =
      'w-full h-full bg-surface overflow-y-auto overflow-x-hidden overscroll-contain m3-scrollbar';
    const corner = this.isFramedCanvas() ? ' rounded-[23px]' : '';
    return this.isDockMode()
      ? `${base}${corner} pb-[calc(7.5rem+env(safe-area-inset-bottom))]`
      : `${base}${corner}`;
  });

  formatAlarmTime(hhmm: string | null | undefined): string {
    return formatTimeDisplay(hhmm, this.layoutService.timeFormat());
  }

  openSettings(section: SettingsSection = 'pomodoro'): void {
    this.settingsCenter.open(section);
  }

  toggleSettings(): void {
    if (this.settingsCenter.isOpen()) {
      this.settingsCenter.close();
      return;
    }
    this.settingsCenter.open('profile');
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

  onLogoutFromSettings(): void {
    this.profileService.clearProfile();
    this.authGateway?.logout();
    void this.router.navigate(['/login']);
  }

  skipToMain(event: Event): void {
    event.preventDefault();
    this.document.getElementById('route-stage')?.focus();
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
