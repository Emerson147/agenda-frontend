import { ChangeDetectionStrategy, Component, computed, input, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { M3ButtonAnchorComponent, M3CardComponent } from '../../../../shared/ui';
import { JournalDayEntry } from '../../models/dashboard.model';

@Component({
  selector: 'app-dashboard-journal-card',
  standalone: true,
  imports: [RouterLink, M3CardComponent, M3ButtonAnchorComponent],
  templateUrl: './dashboard-journal-card.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    class: 'flex flex-col w-full',
  },
})
export class DashboardJournalCardComponent {
  readonly entries = input.required<readonly JournalDayEntry[]>();
  readonly rangeDays = input.required<number>();

  readonly activeIndex = signal(0);

  readonly safeIndex = computed(() => {
    const len = this.entries().length;
    if (len === 0) return 0;
    return Math.min(this.activeIndex(), len - 1);
  });

  readonly currentEntry = computed<JournalDayEntry | null>(() => {
    const list = this.entries();
    return list.length > 0 ? list[this.safeIndex()] : null;
  });

  prevEntry(): void {
    this.activeIndex.update((i) => Math.max(0, i - 1));
  }

  nextEntry(): void {
    const max = Math.max(0, this.entries().length - 1);
    this.activeIndex.update((i) => Math.min(max, i + 1));
  }
}
