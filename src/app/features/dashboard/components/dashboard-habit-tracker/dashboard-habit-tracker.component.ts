import { ChangeDetectionStrategy, Component, computed, inject, input, output, signal } from '@angular/core';
import { AdaptiveLayoutService } from '../../../../core/layout/adaptive-layout.service';
import { M3CardComponent } from '../../../../shared/ui';
import { HistoryRangeDays, TrackerDayCell } from '../../models/dashboard.model';

export interface ChartPopoverState {
  readonly cell: TrackerDayCell;
  readonly leftPercent: number;
  readonly align: 'start' | 'center' | 'end';
}

@Component({
  selector: 'app-dashboard-habit-tracker',
  standalone: true,
  imports: [M3CardComponent],
  templateUrl: './dashboard-habit-tracker.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    class: 'flex flex-col w-full',
  },
})
export class DashboardHabitTrackerComponent {
  readonly adaptiveLayout = inject(AdaptiveLayoutService);

  readonly days = input.required<readonly TrackerDayCell[]>();
  readonly rangeDays = input.required<HistoryRangeDays>();

  readonly openAgendaDate = output<string>();

  readonly hoveredIndex = signal<number | null>(null);

  readonly activePopover = computed<ChartPopoverState | null>(() => {
    const idx = this.hoveredIndex();
    const list = this.days();
    if (idx === null || idx < 0 || idx >= list.length) {
      return null;
    }

    const total = list.length;
    const leftPercent = Number((((idx + 0.5) / total) * 100).toFixed(2));
    const ratio = (idx + 0.5) / total;
    const align: 'start' | 'center' | 'end' =
      ratio < 0.14 ? 'start' : ratio > 0.86 ? 'end' : 'center';

    return {
      cell: list[idx],
      leftPercent,
      align,
    };
  });

  onBarEnter(index: number): void {
    this.hoveredIndex.set(index);
  }

  onBarLeave(index: number): void {
    if (this.hoveredIndex() === index) {
      this.hoveredIndex.set(null);
    }
  }

  getPopoverTransform(align: 'start' | 'center' | 'end'): string {
    if (align === 'start') return 'translateX(-6%)';
    if (align === 'end') return 'translateX(-94%)';
    return 'translateX(-50%)';
  }

  getBarHeightPercent(cell: TrackerDayCell): number {
    if (cell.status === 'empty') {
      return 0;
    }
    return Math.max(16, Math.min(100, cell.completionPercent));
  }

  getBarWidthClass(): string {
    const count = this.days().length;
    if (count <= 7) return 'w-full max-w-[28px]';
    if (count <= 14) return 'w-full max-w-[18px]';
    return 'w-full max-w-[11px]';
  }

  getBarClass(cell: TrackerDayCell, isHovered: boolean): string {
    const width = this.getBarWidthClass();
    if (cell.status === 'empty') {
      const classes = [
        width,
        'h-1.5 rounded-full transition-[background-color,transform] duration-m3-short4 ease-m3-spring-fast-spatial',
      ];
      classes.push(isHovered ? 'bg-outline scale-y-150' : 'bg-outline-sub/55');
      return classes.join(' ');
    }

    const classes = [
      width,
      'rounded-t-full rounded-b-[4px] transition-[height,background-color,transform,opacity,box-shadow] duration-m3-medium1 ease-m3-spring-default-spatial origin-bottom group-active:scale-y-95',
    ];
    if (cell.status === 'closed') {
      classes.push('bg-tertiary');
    } else {
      classes.push('bg-primary');
    }
    classes.push(isHovered ? 'opacity-100 scale-x-115 -translate-y-0.5 shadow-m3-level1' : 'opacity-82');
    return classes.join(' ');
  }

  shouldShowAxisLabel(cell: TrackerDayCell, index: number): boolean {
    const total = this.days().length;
    const isCompact = this.adaptiveLayout.isCompact();
    if (total <= 7) return true;
    if (cell.isToday || index === 0 || index === total - 1) return true;
    if (this.hoveredIndex() === index) return true;
    if (total <= 14) {
      return isCompact ? index % 2 === 0 : true;
    }
    return index % (isCompact ? 6 : 5) === 0;
  }

  shouldShowWeekdayShort(): boolean {
    const total = this.days().length;
    if (total <= 7) return true;
    return total <= 14 && !this.adaptiveLayout.isCompact();
  }

  getDayStatusLabel(cell: TrackerDayCell): string {
    if (cell.status === 'closed') {
      const blocks =
        cell.itemsTotales > 0
          ? `${cell.itemsCompletados}/${cell.itemsTotales} bloques`
          : 'Jornada sellada';
      if (cell.reflexionesCount > 0) {
        const refLabel = cell.reflexionesCount === 1 ? 'reflexión' : 'reflexiones';
        return `${blocks} · ${cell.reflexionesCount} ${refLabel}`;
      }
      return blocks;
    }
    if (cell.status === 'active') {
      return cell.itemsTotales > 0
        ? `${cell.itemsCompletados}/${cell.itemsTotales} bloques en agenda`
        : 'Avance en hábitos';
    }
    return 'Sin registros';
  }
}
