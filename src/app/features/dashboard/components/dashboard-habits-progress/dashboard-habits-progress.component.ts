import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import { M3ButtonAnchorComponent, M3CardComponent } from '../../../../shared/ui';
import { HabitProgressItem } from '../../models/dashboard.model';

@Component({
  selector: 'app-dashboard-habits-progress',
  standalone: true,
  imports: [RouterLink, M3CardComponent, M3ButtonAnchorComponent],
  templateUrl: './dashboard-habits-progress.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    class: 'flex flex-col h-full',
  },
})
export class DashboardHabitsProgressComponent {
  readonly items = input.required<readonly HabitProgressItem[]>();
  readonly completedCount = input.required<number>();
  readonly totalCount = input.required<number>();
}
