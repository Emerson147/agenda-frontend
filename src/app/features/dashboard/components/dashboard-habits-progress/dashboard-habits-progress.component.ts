import { ChangeDetectionStrategy, Component, computed, input, output } from '@angular/core';
import { RouterLink } from '@angular/router';
import {
  M3ButtonAnchorComponent,
  M3CardComponent,
  M3LinearProgressComponent,
} from '../../../../shared/ui';
import { HabitProgressItem } from '../../models/dashboard.model';

@Component({
  selector: 'app-dashboard-habits-progress',
  standalone: true,
  imports: [RouterLink, M3CardComponent, M3ButtonAnchorComponent, M3LinearProgressComponent],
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

  readonly toggleHabit = output<HabitProgressItem>();

  readonly allCompleted = computed(
    () => this.totalCount() > 0 && this.completedCount() >= this.totalCount()
  );

  onHabitClick(habit: HabitProgressItem): void {
    if (habit.isCompleted) return;
    this.toggleHabit.emit(habit);
  }
}
