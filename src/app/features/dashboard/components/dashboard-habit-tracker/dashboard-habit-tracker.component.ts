import { ChangeDetectionStrategy, Component, computed, input, output, signal } from '@angular/core';
import { RutinaDiaria } from '../../../../core/models/agenda.model';
import { M3ButtonComponent, M3CardComponent, M3DividerComponent } from '../../../../shared/ui';
import { HistoryRangeDays, TrackerDayCell } from '../../models/dashboard.model';

@Component({
  selector: 'app-dashboard-habit-tracker',
  standalone: true,
  imports: [M3CardComponent, M3DividerComponent, M3ButtonComponent],
  templateUrl: './dashboard-habit-tracker.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    class: 'flex flex-col h-full',
  },
})
export class DashboardHabitTrackerComponent {
  readonly days = input.required<readonly TrackerDayCell[]>();
  readonly rangeDays = input.required<HistoryRangeDays>();
  readonly streakDays = input.required<number>();
  readonly closedDaysCount = input.required<number>();
  readonly habitsCompletedToday = input.required<number>();
  readonly habitsTotalToday = input.required<number>();
  readonly routines = input.required<readonly RutinaDiaria[]>();

  readonly markHabitSeries = output<string>();
  readonly openAgendaDate = output<string>();

  readonly selectedDayFecha = signal<string | null>(null);

  readonly selectedCell = computed<TrackerDayCell | null>(() => {
    const fecha = this.selectedDayFecha();
    const list = this.days();
    if (!list.length) return null;
    return (fecha ? list.find((d) => d.fecha === fecha) : null) ?? list[list.length - 1];
  });

  selectDay(fecha: string): void {
    this.selectedDayFecha.set(fecha);
  }

  isRoutineDone(rutina: RutinaDiaria): boolean {
    return (rutina.seriesCompletadasHoy ?? 0) >= rutina.seriesTotales;
  }

  getRoutineDots(rutina: RutinaDiaria): boolean[] {
    const total = Math.max(1, Math.min(8, rutina.seriesTotales));
    const done = Math.max(0, Math.min(total, rutina.seriesCompletadasHoy ?? 0));
    return Array.from({ length: total }, (_, idx) => idx < done);
  }

  getDayStatusLabel(cell: TrackerDayCell): string {
    if (cell.status === 'closed') {
      return cell.reflexionesCount > 0
        ? `Jornada cerrada con ${cell.reflexionesCount} ${cell.reflexionesCount === 1 ? 'reflexión' : 'reflexiones'}`
        : 'Jornada cerrada';
    }
    if (cell.status === 'active') {
      return cell.itemsTotales > 0
        ? `${cell.itemsCompletados}/${cell.itemsTotales} bloques en agenda`
        : 'Actividad registrada';
    }
    return 'Sin registros guardados';
  }
}
