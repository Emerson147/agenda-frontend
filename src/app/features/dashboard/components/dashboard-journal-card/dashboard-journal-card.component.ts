import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import { M3ButtonAnchorComponent, M3CardComponent, M3DividerComponent } from '../../../../shared/ui';
import { JournalDayEntry } from '../../models/dashboard.model';

@Component({
  selector: 'app-dashboard-journal-card',
  standalone: true,
  imports: [RouterLink, M3CardComponent, M3DividerComponent, M3ButtonAnchorComponent],
  templateUrl: './dashboard-journal-card.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    class: 'flex flex-col h-full',
  },
})
export class DashboardJournalCardComponent {
  readonly entries = input.required<readonly JournalDayEntry[]>();
  readonly rangeDays = input.required<number>();
}
