import { ChangeDetectionStrategy, Component, computed, input, output, signal } from '@angular/core';
import {
  Recordatorio,
  RutinaDiaria,
  TipoItemAgenda,
  formatDiasSemanaSummary,
} from '../../../../core/models/agenda.model';
import { TareaEnfoque } from '../../../../core/models/tarea-enfoque.model';
import {
  M3ButtonComponent,
  M3ButtonGroupComponent,
  M3ButtonGroupOption,
  M3CardComponent,
} from '../../../../shared/ui';

export type IntentionTrayTab = 'ENFOQUE' | 'RUTINA' | 'RECORDATORIO';

export interface IntentionQuickScheduleEvent {
  readonly tipo: TipoItemAgenda;
  readonly itemId: string;
}

@Component({
  selector: 'app-calendar-intentions-card',
  standalone: true,
  imports: [M3CardComponent, M3ButtonComponent, M3ButtonGroupComponent],
  templateUrl: './calendar-intentions-card.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class CalendarIntentionsCardComponent {
  readonly focusTasks = input.required<readonly TareaEnfoque[]>();
  readonly routines = input.required<readonly RutinaDiaria[]>();
  readonly reminders = input.required<readonly Recordatorio[]>();
  readonly targetDayLabel = input.required<string>();
  readonly targetDayClosed = input<boolean>(false);

  readonly scheduleExisting = output<IntentionQuickScheduleEvent>();

  readonly activeTab = signal<IntentionTrayTab>('ENFOQUE');

  readonly tabOptions: M3ButtonGroupOption[] = [
    { id: 'ENFOQUE', label: 'Enfoques', width: 'narrow' },
    { id: 'RUTINA', label: 'Hábitos', width: 'narrow' },
    { id: 'RECORDATORIO', label: 'Avisos', width: 'narrow' },
  ];

  readonly totalIntentions = computed(
    () => this.focusTasks().length + this.reminders().length
  );

  onTabChange(ids: string[]): void {
    const next = ids[0] as IntentionTrayTab | undefined;
    if (next) {
      this.activeTab.set(next);
    }
  }

  getRoutineMeta(rutina: RutinaDiaria): string {
    const series = rutina.seriesTotales === 1 ? '1 vez/día' : `${rutina.seriesTotales} series`;
    const days = formatDiasSemanaSummary(rutina.diasSemana);
    return days === 'Todos los días' ? series : `${series} · ${days}`;
  }
}
