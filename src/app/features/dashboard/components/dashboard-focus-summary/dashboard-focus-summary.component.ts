import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  computed,
  inject,
  input,
  output,
  signal,
  viewChild,
} from '@angular/core';
import { RouterLink } from '@angular/router';
import { StageOverlayService } from '../../../../core/dialog/stage-overlay.service';
import { Recordatorio } from '../../../../core/models/agenda.model';
import { Idea } from '../../../../core/models/idea.model';
import { TareaEnfoque } from '../../../../core/models/tarea-enfoque.model';
import {
  M3ButtonAnchorComponent,
  M3ButtonComponent,
  M3ButtonGroupComponent,
  M3ButtonGroupOption,
  M3CardComponent,
} from '../../../../shared/ui';

export type DashboardTrayTab = 'focus' | 'ideas' | 'reminders';

const DASHBOARD_TRAY_ORDER: Readonly<Record<DashboardTrayTab, number>> = {
  focus: 0,
  ideas: 1,
  reminders: 2,
};

@Component({
  selector: 'app-dashboard-focus-summary',
  standalone: true,
  imports: [
    RouterLink,
    M3CardComponent,
    M3ButtonComponent,
    M3ButtonAnchorComponent,
    M3ButtonGroupComponent,
  ],
  templateUrl: './dashboard-focus-summary.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    class: 'flex flex-col w-full',
  },
})
export class DashboardFocusSummaryComponent {
  private readonly stageOverlay = inject(StageOverlayService);
  private readonly trayPanelStage = viewChild<ElementRef<HTMLElement>>('trayPanelStage');

  readonly pendingTasks = input.required<readonly TareaEnfoque[]>();
  readonly isPomodoroRunning = input<boolean>(false);
  readonly pendingIdeas = input<readonly Idea[]>([]);
  readonly pendingReminders = input<readonly Recordatorio[]>([]);

  readonly launchTask = output<TareaEnfoque>();
  readonly completeReminder = output<Recordatorio>();

  readonly activeTab = signal<DashboardTrayTab>('focus');

  readonly tabOptions = computed<M3ButtonGroupOption[]>(() => [
    { id: 'focus', label: 'Enfoques', badge: this.pendingTasks().length, width: 'narrow' },
    { id: 'ideas', label: 'Ideas', badge: this.pendingIdeas().length, width: 'narrow' },
    { id: 'reminders', label: 'Recordatorios', badge: this.pendingReminders().length, width: 'narrow' },
  ]);

  onTabChange(ids: string[]): void {
    const picked = ids[0] as DashboardTrayTab | undefined;
    const current = this.activeTab();
    if (!picked || picked === current) return;

    if (picked === 'focus' || picked === 'ideas' || picked === 'reminders') {
      const direction =
        DASHBOARD_TRAY_ORDER[picked] < DASHBOARD_TRAY_ORDER[current] ? 'backward' : 'forward';
      this.stageOverlay.runPeerSlide(
        direction,
        () => {
          this.activeTab.set(picked);
        },
        this.trayPanelStage()?.nativeElement
      );
    }
  }
}
