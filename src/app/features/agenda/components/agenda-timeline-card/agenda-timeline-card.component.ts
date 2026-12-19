import { ChangeDetectionStrategy, Component, computed, input, output } from '@angular/core';
import { AgendaItem, FaseDia, ReflexionDiaria } from '../../../../core/models/agenda.model';
import { TimeFormat, formatTimeDisplay } from '../../../../core/utils/time-format.util';
import { M3ButtonComponent, M3CardComponent, M3DividerComponent } from '../../../../shared/ui';

const TIPO_LABEL: Record<AgendaItem['tipo'], string> = {
  ENFOQUE: 'Enfoque profundo',
  RECORDATORIO: 'Recordatorio',
  RUTINA: 'Hábito',
};

interface PhaseSectionMeta {
  readonly id: FaseDia;
  readonly label: string;
  readonly icon: string;
  readonly startHhmm: string;
  readonly endHhmm: string;
  readonly defaultHint: string;
}

const PHASE_SECTIONS: readonly PhaseSectionMeta[] = [
  {
    id: 'MANANA',
    label: 'Mañana',
    icon: 'wb_twilight',
    startHhmm: '06:00',
    endHhmm: '12:00',
    defaultHint: '08:00',
  },
  {
    id: 'TARDE',
    label: 'Tarde',
    icon: 'wb_sunny',
    startHhmm: '12:00',
    endHhmm: '19:00',
    defaultHint: '14:00',
  },
  {
    id: 'NOCHE',
    label: 'Noche',
    icon: 'bedtime',
    startHhmm: '19:00',
    endHhmm: '23:59',
    defaultHint: '20:00',
  },
];

export interface TimelinePhaseGroup {
  readonly id: FaseDia;
  readonly label: string;
  readonly icon: string;
  readonly rangeLabel: string;
  readonly defaultHintLabel: string;
  readonly isCurrent: boolean;
  readonly items: readonly AgendaItem[];
}

function getCurrentPhase(hour: number): FaseDia {
  if (hour >= 5 && hour < 12) return 'MANANA';
  if (hour >= 12 && hour < 19) return 'TARDE';
  return 'NOCHE';
}

function formatCurrentLocalHHmm(date: Date): string {
  const h = String(date.getHours()).padStart(2, '0');
  const m = String(date.getMinutes()).padStart(2, '0');
  return `${h}:${m}`;
}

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
  readonly isToday = input<boolean>(true);
  readonly reflexiones = input<readonly ReflexionDiaria[]>([]);
  readonly zonaHoraria = input<string>('America/Lima');
  readonly timeFormat = input<TimeFormat>('12h');
  readonly isCopyingSchedule = input<boolean>(false);

  readonly planRequested = output<void>();
  readonly planForPhase = output<FaseDia>();
  readonly copyPreviousRequested = output<void>();
  readonly closeDayRequested = output<void>();
  readonly focusItem = output<AgendaItem>();
  readonly completeReminder = output<string>();
  readonly markRoutineSeries = output<string>();
  readonly unscheduleItem = output<AgendaItem>();

  private readonly nowSnapshot = new Date();

  readonly currentTimeLabel = computed(() =>
    formatTimeDisplay(formatCurrentLocalHHmm(this.nowSnapshot), this.timeFormat())
  );

  readonly phaseGroups = computed<readonly TimelinePhaseGroup[]>(() => {
    const grouped = this.itemsByPhase();
    const activePhase = this.isToday() ? getCurrentPhase(this.nowSnapshot.getHours()) : null;

    return PHASE_SECTIONS.map((meta) => {
      const items = [...(grouped[meta.id] ?? [])].sort((a, b) =>
        (a.horaProgramada ?? '99:99').localeCompare(b.horaProgramada ?? '99:99')
      );
      return {
        id: meta.id,
        label: meta.label,
        icon: meta.icon,
        rangeLabel: `${formatTimeDisplay(meta.startHhmm, this.timeFormat())} – ${formatTimeDisplay(meta.endHhmm, this.timeFormat())}`,
        defaultHintLabel: formatTimeDisplay(meta.defaultHint, this.timeFormat()),
        isCurrent: activePhase === meta.id,
        items,
      };
    });
  });

  readonly totalScheduled = computed(() =>
    this.phaseGroups().reduce((sum, group) => sum + group.items.length, 0)
  );

  getTipoLabel(tipo: AgendaItem['tipo']): string {
    return TIPO_LABEL[tipo];
  }

  formatTime(hhmm: string | null | undefined): string {
    return formatTimeDisplay(hhmm, this.timeFormat());
  }
}
