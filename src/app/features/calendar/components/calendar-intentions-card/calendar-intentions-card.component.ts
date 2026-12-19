import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  computed,
  inject,
  input,
  output,
  signal,
  viewChild,
} from '@angular/core';
import { StageOverlayService } from '../../../../core/dialog/stage-overlay.service';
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

const INTENTION_TAB_ORDER: Readonly<Record<IntentionTrayTab, number>> = {
  ENFOQUE: 0,
  RUTINA: 1,
  RECORDATORIO: 2,
};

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
  private readonly stageOverlay = inject(StageOverlayService);
  private readonly trayPanelStage = viewChild<ElementRef<HTMLElement>>('trayPanelStage');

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
    { id: 'RECORDATORIO', label: 'Recordatorios', width: 'narrow' },
  ];

  readonly totalIntentions = computed(
    () => this.focusTasks().length + this.reminders().length
  );

  onTabChange(ids: string[]): void {
    const next = ids[0] as IntentionTrayTab | undefined;
    const current = this.activeTab();
    if (!next || next === current) return;

    const direction =
      INTENTION_TAB_ORDER[next] < INTENTION_TAB_ORDER[current] ? 'backward' : 'forward';
    this.stageOverlay.runPeerSlide(
      direction,
      () => {
        this.activeTab.set(next);
      },
      this.trayPanelStage()?.nativeElement
    );
  }

  getRoutineMeta(rutina: RutinaDiaria): string {
    const series = rutina.seriesTotales === 1 ? '1 vez/día' : `${rutina.seriesTotales} series`;
    const days = formatDiasSemanaSummary(rutina.diasSemana);
    return days === 'Todos los días' ? series : `${series} · ${days}`;
  }
}
