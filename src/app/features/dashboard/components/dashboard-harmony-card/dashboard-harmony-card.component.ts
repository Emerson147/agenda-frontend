import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import {
  M3CardComponent,
  M3CircularProgressComponent,
  M3LinearProgressComponent,
} from '../../../../shared/ui';
import { RealHarmonySnapshot } from '../../models/dashboard.model';

@Component({
  selector: 'app-dashboard-harmony-card',
  standalone: true,
  imports: [M3CardComponent, M3CircularProgressComponent, M3LinearProgressComponent],
  templateUrl: './dashboard-harmony-card.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    class: 'flex flex-col h-full',
  },
})
export class DashboardHarmonyCardComponent {
  readonly snapshot = input.required<RealHarmonySnapshot>();
}
