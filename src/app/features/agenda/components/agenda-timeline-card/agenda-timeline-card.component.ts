import { ChangeDetectionStrategy, Component, computed, input, output } from '@angular/core';
import { AgendaItem, FaseDia, ReflexionDiaria } from '../../../../core/models/agenda.model';
import { TimeFormat, formatTimeDisplay } from '../../../../core/utils/time-format.util';
import { M3ButtonComponent, M3CardComponent, M3DividerComponent } from '../../../../shared/ui';

const TIPO_LABEL: Record<AgendaItem['tipo'], string> = {
  ENFOQUE: 'Enfoque profundo',
  RECORDATORIO: 'Recordatorio',
  RUTINA: 'Hábito / Rutina',
};

const FASE_LABEL: Record<FaseDia, string> = {
  MANANA: 'Mañana',
  TARDE: 'Tarde',
  NOCHE: 'Noche',
};

const FASE_RANK: Record<FaseDia, number> = {
  MANANA: 0,
  TARDE: 1,
  NOCHE: 2,
};

@Component({
  selector: 'app-agenda-timeline-card',
  standalone: true,
  imports: [M3CardComponent, M3DividerComponent, M3ButtonComponent],
  templateUrl: './agenda-timeline-card.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    class: 'flex flex-col flex-1',
  },
})
export class AgendaTimelineCardComponent {
  readonly itemsByPhase = input.required<Record<FaseDia, AgendaItem[]>>();
  readonly diaCerrado = input<boolean>(false);
  readonly reflexiones = input<readonly ReflexionDiaria[]>([]);
  readonly zonaHoraria = input<string>('America/Lima');
  readonly timeFormat = input<TimeFormat>('12h');
  readonly addButtonVtName = input<string | null>(null);
  readonly addButtonInvisible = input<boolean>(false);
  readonly isCopyingSchedule = input<boolean>(false);

  readonly planRequested = output<void>();
  readonly planForPhase = output<FaseDia>();
  readonly copyPreviousRequested = output<void>();
  readonly focusItem = output<AgendaItem>();
  readonly completeReminder = output<string>();
  readonly markRoutineSeries = output<string>();
  readonly unscheduleItem = output<AgendaItem>();

  readonly chronologicalItems = computed<readonly AgendaItem[]>(() => {
    const grouped = this.itemsByPhase();
    const all = [...grouped.MANANA, ...grouped.TARDE, ...grouped.NOCHE];
    return all.sort((a, b) => {
      const hourCmp = (a.horaProgramada ?? '99:99').localeCompare(b.horaProgramada ?? '99:99');
      if (hourCmp !== 0) return hourCmp;
      return FASE_RANK[a.faseDia] - FASE_RANK[b.faseDia];
    });
  });

  readonly totalScheduled = computed(() => this.chronologicalItems().length);

  getTipoLabel(tipo: AgendaItem['tipo']): string {
    return TIPO_LABEL[tipo];
  }

  getFaseLabel(fase: FaseDia): string {
    return FASE_LABEL[fase];
  }

  formatTime(hhmm: string | null | undefined): string {
    return formatTimeDisplay(hhmm, this.timeFormat());
  }
}
