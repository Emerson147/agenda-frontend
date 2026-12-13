import { ChangeDetectionStrategy, Component, computed, input, output } from '@angular/core';
import { AgendaItem, FaseDia, ReflexionDiaria } from '../../../../core/models/agenda.model';
import { M3ButtonComponent, M3CardComponent, M3DividerComponent } from '../../../../shared/ui';

interface PhaseSection {
  readonly phase: FaseDia;
  readonly label: string;
  readonly icon: string;
  readonly items: readonly AgendaItem[];
}

const TIPO_LABEL: Record<AgendaItem['tipo'], string> = {
  ENFOQUE: 'Enfoque',
  RECORDATORIO: 'Recordatorio',
  RUTINA: 'Rutina diaria',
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

  readonly planRequested = output<void>();
  readonly focusItem = output<AgendaItem>();
  readonly completeReminder = output<string>();
  readonly markRoutineSeries = output<string>();
  readonly unscheduleItem = output<AgendaItem>();

  readonly sections = computed<readonly PhaseSection[]>(() => {
    const grouped = this.itemsByPhase();
    return [
      { phase: 'MANANA', label: 'Mañana', icon: 'wb_twilight', items: grouped.MANANA },
      { phase: 'TARDE', label: 'Tarde', icon: 'wb_sunny', items: grouped.TARDE },
      { phase: 'NOCHE', label: 'Noche', icon: 'bedtime', items: grouped.NOCHE },
    ];
  });

  readonly totalScheduled = computed(() => {
    const grouped = this.itemsByPhase();
    return grouped.MANANA.length + grouped.TARDE.length + grouped.NOCHE.length;
  });

  getTipoLabel(tipo: AgendaItem['tipo']): string {
    return TIPO_LABEL[tipo];
  }
}
