import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { M3CardComponent, M3DividerComponent, M3LinearProgressComponent } from '../../../../shared/ui';
import {
  BitacoraMonthMetric,
  BitacoraPeriodSummary,
  BitacoraTypeMetric,
  BitacoraWeekdayMetric,
} from '../../models/bitacora.model';

@Component({
  selector: 'app-bitacora-insights',
  standalone: true,
  imports: [M3CardComponent, M3DividerComponent, M3LinearProgressComponent],
  templateUrl: './bitacora-insights.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class BitacoraInsightsComponent {
  readonly summary = input.required<BitacoraPeriodSummary>();
  readonly typeBreakdown = input.required<readonly BitacoraTypeMetric[]>();
  readonly monthlyEvolution = input.required<readonly BitacoraMonthMetric[]>();
  readonly weekdayConsistency = input.required<readonly BitacoraWeekdayMetric[]>();

  readonly visibleMonths = computed<readonly BitacoraMonthMetric[]>(() =>
    this.monthlyEvolution().slice(-4)
  );

  weekdayBarHeight(percent: number): number {
    return percent > 0 ? Math.max(14, percent) : 0;
  }
}
