import { ChangeDetectionStrategy, Component, computed, input, output, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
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
    { id: 'reminders', label: 'Avisos', badge: this.pendingReminders().length, width: 'narrow' },
  ]);

  onTabChange(ids: string[]): void {
    const picked = ids[0] as DashboardTrayTab | undefined;
    if (picked === 'focus' || picked === 'ideas' || picked === 'reminders') {
      this.activeTab.set(picked);
    }
  }
}
