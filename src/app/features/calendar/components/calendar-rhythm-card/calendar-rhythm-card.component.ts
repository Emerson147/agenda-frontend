import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { M3CardComponent } from '../../../../shared/ui';
import {
  CalendarWeekSummary,
  formatFocusMinutes,
} from '../../services/calendar-week-state.service';

@Component({
  selector: 'app-calendar-rhythm-card',
  standalone: true,
  imports: [M3CardComponent],
  templateUrl: './calendar-rhythm-card.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class CalendarRhythmCardComponent {
  readonly summary = input.required<CalendarWeekSummary>();

  readonly totalFocusLabel = computed(() =>
    formatFocusMinutes(this.summary().totalFocusMinutes)
  );

  readonly distribution = computed(() => {
    const s = this.summary();
    const total = Math.max(1, s.totalBlocks);
    return {
      focusPct: Math.round((s.focusCount / total) * 100),
      routinePct: Math.round((s.routineCount / total) * 100),
      reminderPct: Math.round((s.reminderCount / total) * 100),
    };
  });
}
