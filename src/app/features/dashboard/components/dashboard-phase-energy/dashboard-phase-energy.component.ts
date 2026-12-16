import { ChangeDetectionStrategy, Component, computed, input, output } from '@angular/core';
import {
  M3ButtonComponent,
  M3CardComponent,
  M3DividerComponent,
  M3LinearProgressComponent,
} from '../../../../shared/ui';
import {
  DashboardNowSnapshot,
  PhasePerformanceMetric,
} from '../../models/dashboard.model';

@Component({
  selector: 'app-dashboard-phase-energy',
  standalone: true,
  imports: [M3CardComponent, M3DividerComponent, M3ButtonComponent, M3LinearProgressComponent],
  templateUrl: './dashboard-phase-energy.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    class: 'flex flex-col h-full',
  },
})
export class DashboardPhaseEnergyComponent {
  readonly now = input.required<DashboardNowSnapshot>();
  readonly phases = input.required<readonly PhasePerformanceMetric[]>();

  readonly activateNow = output<DashboardNowSnapshot>();

  readonly peakPhaseLabel = computed(() => {
    const peak = this.phases().find((p) => p.isPeak);
    return peak ? `Tu mayor rendimiento es en la ${peak.label.toLowerCase()}` : 'Completa bloques para descubrir tu mejor franja';
  });
}
