import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';
import { PeriodAnalyticsSnapshot, SolarRitual } from '../models/dashboard.model';
import { DashboardPomodoroChartComponent } from './dashboard-pomodoro-chart.component';
import { DashboardSolarRitualsComponent } from './dashboard-solar-rituals.component';

@Component({
  selector: 'app-dashboard-secondary-bento',
  standalone: true,
  imports: [DashboardPomodoroChartComponent, DashboardSolarRitualsComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="grid grid-cols-1 lg:grid-cols-12 gap-6">
      <div class="lg:col-span-7">
        <app-dashboard-pomodoro-chart [snapshot]="snapshot()" />
      </div>

      <div class="lg:col-span-5">
        <app-dashboard-solar-rituals
          [rituals]="rituals()"
          [completedToday]="completedToday()"
          [ritualsPercent]="ritualsPercent()"
          [calmStreakDays]="snapshot().calmStreakDays"
          (toggleToday)="toggleRitual.emit($event)" />
      </div>
    </div>
  `,
})
export class DashboardSecondaryBentoComponent {
  readonly snapshot = input.required<PeriodAnalyticsSnapshot>();
  readonly rituals = input.required<readonly SolarRitual[]>();
  readonly completedToday = input.required<number>();
  readonly ritualsPercent = input.required<number>();

  readonly toggleRitual = output<SolarRitual['id']>();
}
