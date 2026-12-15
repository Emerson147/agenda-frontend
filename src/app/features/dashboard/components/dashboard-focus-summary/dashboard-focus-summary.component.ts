import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';
import { RouterLink } from '@angular/router';
import { TareaEnfoque } from '../../../../core/models/tarea-enfoque.model';
import {
  M3ButtonAnchorComponent,
  M3ButtonComponent,
  M3CardComponent,
  M3DividerComponent,
} from '../../../../shared/ui';

@Component({
  selector: 'app-dashboard-focus-summary',
  standalone: true,
  imports: [
    RouterLink,
    M3CardComponent,
    M3DividerComponent,
    M3ButtonComponent,
    M3ButtonAnchorComponent,
  ],
  templateUrl: './dashboard-focus-summary.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    class: 'flex flex-col h-full',
  },
})
export class DashboardFocusSummaryComponent {
  readonly pendingTasks = input.required<readonly TareaEnfoque[]>();
  readonly completedTasksCount = input.required<number>();
  readonly activeSanctuaryTask = input<TareaEnfoque | null>(null);
  readonly isPomodoroRunning = input<boolean>(false);
  readonly pendingRemindersCount = input<number>(0);

  readonly launchTask = output<TareaEnfoque>();
}
