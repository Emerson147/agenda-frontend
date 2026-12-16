import { ChangeDetectionStrategy, Component, computed, input, output } from '@angular/core';
import { RouterLink } from '@angular/router';
import { M3ButtonAnchorComponent, M3CardComponent, M3DividerComponent } from '../../../../shared/ui';
import { DashboardWeekDayDot, DashboardWeekPulse } from '../../models/dashboard.model';

@Component({
  selector: 'app-dashboard-profile-rail',
  standalone: true,
  imports: [RouterLink, M3CardComponent, M3DividerComponent, M3ButtonAnchorComponent],
  templateUrl: './dashboard-profile-rail.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    class: 'block w-full',
  },
})
export class DashboardProfileRailComponent {
  readonly displayName = input<string>('');
  readonly zonaHoraria = input<string>('UTC');
  readonly weekPulse = input.required<DashboardWeekPulse>();

  readonly openAgendaDate = output<string>();

  readonly resolvedName = computed(() => this.displayName().trim() || 'Practicante');

  readonly initial = computed(() => this.resolvedName().charAt(0).toUpperCase());

  getWeekDayClass(day: DashboardWeekDayDot): string {
    const classes = [
      'focus-ring-m3 flex flex-col items-center justify-center py-2 px-1 rounded-m3-lg hover:rounded-full active:rounded-m3-sm transition-[background-color,color,border-radius,transform] duration-m3-short4 ease-m3-spring-fast-spatial cursor-pointer tabular-nums hover:-translate-y-0.5 active:scale-95',
    ];

    if (day.status === 'closed') {
      classes.push('bg-tertiary text-on-tertiary');
    } else if (day.status === 'active') {
      classes.push('bg-primary-box text-on-primary-box');
    } else {
      classes.push('bg-surface-high text-muted hover:text-main');
    }

    if (day.isToday) {
      classes.push('ring-2 ring-primary ring-offset-2 ring-offset-surface-box');
    }

    return classes.join(' ');
  }
}
