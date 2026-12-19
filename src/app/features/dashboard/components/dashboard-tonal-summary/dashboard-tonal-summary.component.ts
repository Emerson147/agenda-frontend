import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { M3CardComponent, M3LinearProgressComponent } from '../../../../shared/ui';
import {
  HistoryRangeDays,
  TrackerDayCell,
  formatDashboardDuration,
} from '../../models/dashboard.model';

interface SparklinePaths {
  readonly line: string;
  readonly area: string;
  readonly hasData: boolean;
}

@Component({
  selector: 'app-dashboard-tonal-summary',
  standalone: true,
  imports: [M3CardComponent, M3LinearProgressComponent],
  templateUrl: './dashboard-tonal-summary.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    class: 'block w-full',
  },
})
export class DashboardTonalSummaryComponent {
  readonly days = input.required<readonly TrackerDayCell[]>();
  readonly rangeDays = input.required<HistoryRangeDays>();
  readonly averageCompletionPercent = input.required<number>();
  readonly closedDaysCount = input.required<number>();
  readonly activeDaysCount = input.required<number>();
  readonly streakDays = input.required<number>();
  readonly bestStreakDays = input.required<number>();
  readonly totalFocusMinutes = input.required<number>();
  readonly completedCycles = input.required<number>();
  readonly estimatedCycles = input.required<number>();
  readonly focusPercent = input.required<number>();
  readonly completedTasksCount = input.required<number>();
  readonly focusQualityPercent = input<number | null>(null);
  readonly peakFocusPhaseLabel = input<string | null>(null);

  readonly formattedFocusDuration = computed(() =>
    formatDashboardDuration(this.totalFocusMinutes())
  );

  readonly focusFooterTooltip = computed(() => {
    const quality = this.focusQualityPercent();
    const peak = this.peakFocusPhaseLabel();
    const parts = [
      `${this.completedCycles()}/${this.estimatedCycles()} ciclos de enfoque`,
      `${this.completedTasksCount()} ${this.completedTasksCount() === 1 ? 'tarea completada' : 'tareas completadas'}`,
    ];
    if (quality !== null) {
      parts.push(`${quality}% de ciclos completados sin interrupciones`);
    }
    if (peak) {
      parts.push(`Franja más productiva: ${peak}`);
    }
    return parts.join(' · ');
  });

  readonly activeDaysPercent = computed(() => {
    const total = Math.max(1, this.rangeDays());
    return Math.min(100, Math.round((this.activeDaysCount() / total) * 100));
  });

  /** Builds a smooth quadratic Bezier SVG sparkline across the active window (viewBox 120x30). */
  readonly sparkline = computed<SparklinePaths>(() => {
    const list = this.days();
    if (list.length < 2) {
      return { line: '', area: '', hasData: false };
    }

    const width = 120;
    const height = 30;
    const padY = 4;
    const usableH = height - padY * 2;
    const stepX = width / (list.length - 1);

    const pts = list.map((cell, i) => ({
      x: Number((i * stepX).toFixed(2)),
      y: Number(
        (height - padY - (Math.min(100, Math.max(0, cell.completionPercent)) / 100) * usableH).toFixed(2)
      ),
    }));

    const hasData = list.some((c) => c.completionPercent > 0);
    let line = `M ${pts[0].x} ${pts[0].y}`;
    for (let i = 1; i < pts.length; i++) {
      const prev = pts[i - 1];
      const curr = pts[i];
      const midX = Number(((prev.x + curr.x) / 2).toFixed(2));
      line += ` Q ${prev.x} ${prev.y}, ${midX} ${Number(((prev.y + curr.y) / 2).toFixed(2))}`;
    }
    const last = pts[pts.length - 1];
    line += ` T ${last.x} ${last.y}`;

    const area = `${line} L ${width} ${height} L 0 ${height} Z`;
    return { line, area, hasData };
  });
}
