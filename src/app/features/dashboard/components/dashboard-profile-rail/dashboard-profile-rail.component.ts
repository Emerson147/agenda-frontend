import {
  ChangeDetectionStrategy,
  ChangeDetectorRef,
  Component,
  computed,
  inject,
  input,
  output,
} from '@angular/core';
import { RouterLink } from '@angular/router';
import { SettingsCenterService } from '../../../../core/services/settings-center.service';
import { M3ButtonAnchorComponent, M3CardComponent } from '../../../../shared/ui';
import { DashboardWeekDayDot, DashboardWeekPulse } from '../../models/dashboard.model';

@Component({
  selector: 'app-dashboard-profile-rail',
  standalone: true,
  imports: [RouterLink, M3CardComponent, M3ButtonAnchorComponent],
  templateUrl: './dashboard-profile-rail.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    class: 'block w-full',
  },
})
export class DashboardProfileRailComponent {
  private readonly cdr = inject(ChangeDetectorRef);
  private readonly settingsCenter = inject(SettingsCenterService);

  readonly displayName = input<string>('');
  readonly zonaHoraria = input<string>('UTC');
  readonly weekPulse = input.required<DashboardWeekPulse>();

  readonly openAgendaDate = output<string>();

  readonly resolvedName = computed(() => this.displayName().trim() || 'Practicante');

  readonly initial = computed(() => this.resolvedName().charAt(0).toUpperCase());

  readonly cityLabel = computed(() => {
    const raw = this.zonaHoraria().trim();
    if (!raw) return 'Horario local';
    const segment = raw.split('/').pop() ?? raw;
    return segment.replace(/_/g, ' ');
  });

  readonly profileEditVtName = computed(() =>
    this.settingsCenter.vtSource() === 'dashboard-profile' && !this.settingsCenter.isOpen()
      ? 'dialog-transform'
      : null
  );

  readonly profileEditInvisible = computed(
    () => this.settingsCenter.vtSource() === 'dashboard-profile' && this.settingsCenter.isOpen()
  );

  openProfileSettings(): void {
    this.settingsCenter.open('profile', 'dashboard-profile', () => this.cdr.detectChanges());
  }

  getWeekDayClass(day: DashboardWeekDayDot): string {
    const classes = [
      'focus-ring-m3 flex flex-col items-center justify-center py-2 px-1 rounded-m3-lg hover:rounded-full active:rounded-m3-sm transition-[background-color,color,border-radius,transform] duration-m3-short4 ease-m3-spring-fast-spatial cursor-pointer tabular-nums hover:-translate-y-0.5 active:scale-95',
    ];

    if (day.status === 'closed') {
      classes.push('bg-tertiary text-on-tertiary');
    } else if (day.status === 'active') {
      classes.push('bg-tertiary-box text-on-tertiary-box');
    } else {
      classes.push('bg-surface-high text-muted hover:text-main');
    }

    if (day.isToday) {
      classes.push('ring-2 ring-primary ring-offset-2 ring-offset-surface-box');
    }

    return classes.join(' ');
  }
}
