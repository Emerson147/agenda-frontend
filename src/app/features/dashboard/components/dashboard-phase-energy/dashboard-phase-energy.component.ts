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
    const peaks = this.phases().filter((p) => p.isPeak);
    if (peaks.length === 0) {
      return 'Completa bloques para descubrir tu mejor franja';
    }
    if (peaks.length === 1) {
      return `Tu mayor rendimiento es en la ${peaks[0].label.toLowerCase()}`;
    }
    if (peaks.length === 2) {
      return `Rendimiento parejo en ${peaks[0].label.toLowerCase()} y ${peaks[1].label.toLowerCase()}`;
    }
    return 'Rendimiento equilibrado en todas las franjas';
  });
}
