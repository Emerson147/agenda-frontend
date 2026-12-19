import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  computed,
  effect,
  inject,
  input,
  model,
  output,
  signal,
  untracked,
  viewChild,
} from '@angular/core';
import { FormsModule } from '@angular/forms';
import { StageOverlayService } from '../../../../core/dialog/stage-overlay.service';
import {
  AgendaItem,
  DiaSemana,
  FaseDia,
  Recordatorio,
  RutinaDiaria,
  TODOS_LOS_DIAS,
  TipoItemAgenda,
  formatDiasSemanaSummary,
} from '../../../../core/models/agenda.model';
import { TareaEnfoque } from '../../../../core/models/tarea-enfoque.model';
import {
  ScheduleConflict,
  TimeFormat,
  detectScheduleConflict,
  findNextAvailableTimeInPhase,
  formatTimeDisplay,
} from '../../../../core/utils/time-format.util';
import {
  M3ButtonComponent,
  M3ButtonGroupComponent,
  M3ButtonGroupOption,
  M3DialogComponent,
  M3DividerComponent,
  M3SwitchComponent,
  M3TextFieldComponent,
  M3TimePickerComponent,
} from '../../../../shared/ui';
import { AgendaWeekdayPickerComponent } from '../agenda-weekday-picker/agenda-weekday-picker.component';

export type PlanSourceMode = 'new' | 'existing';

export interface AgendaPlanPreset {
  readonly tipo?: TipoItemAgenda;
  readonly mode?: PlanSourceMode;
  readonly itemId?: string;
  readonly faseDia?: FaseDia;
  readonly horaProgramada?: string | null;
  readonly scheduleInTimeline?: boolean;
  readonly headline?: string;
}

export interface AgendaPlanSubmit {
  readonly mode: PlanSourceMode;
  readonly tipo: TipoItemAgenda;
  readonly titulo: string;
  readonly itemId: string;
  readonly pomodorosEstimados: number;
  readonly seriesTotales: number;
  readonly diasSemana: readonly DiaSemana[];
  readonly scheduleInTimeline: boolean;
  readonly faseDia: FaseDia;
  readonly horaProgramada: string;
}

interface SelectableItemOption {
  readonly id: string;
  readonly label: string;
  readonly meta: string;
}

const DEFAULT_PHASE_HOURS: Record<FaseDia, string> = {
  MANANA: '08:00',
  TARDE: '14:00',
  NOCHE: '20:00',
};

const TIPO_ORDER: Readonly<Record<TipoItemAgenda, number>> = {
  ENFOQUE: 0,
  RUTINA: 1,
  RECORDATORIO: 2,
};

const SOURCE_MODE_ORDER: Readonly<Record<PlanSourceMode, number>> = {
  new: 0,
  existing: 1,
};

const PHASE_TIME_PRESETS: Record<FaseDia, readonly string[]> = {
  MANANA: ['06:00', '07:00', '08:00', '10:00'],
  TARDE: ['13:00', '14:00', '16:00', '18:00'],
  NOCHE: ['19:30', '20:00', '21:00', '22:00'],
};

export function inferPhaseFromHour(hourValue: string): FaseDia | null {
  const match = /^(\d{2}):(\d{2})$/.exec(hourValue.trim());
  if (!match) return null;
  const hour = Number(match[1]);
  if (hour >= 5 && hour < 12) return 'MANANA';
  if (hour >= 12 && hour < 19) return 'TARDE';
  return 'NOCHE';
}

@Component({
  selector: 'app-agenda-plan-dialog',
  standalone: true,
  imports: [
    FormsModule,
    M3DialogComponent,
    M3DividerComponent,
    M3ButtonComponent,
    M3ButtonGroupComponent,
    M3SwitchComponent,
    M3TextFieldComponent,
    M3TimePickerComponent,
    AgendaWeekdayPickerComponent,
  ],
  templateUrl: './agenda-plan-dialog.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AgendaPlanDialogComponent {
  private readonly stageOverlay = inject(StageOverlayService);
  private readonly planFormStage = viewChild<ElementRef<HTMLElement>>('planFormStage');

  readonly open = model<boolean>(false);
  readonly diaCerrado = input<boolean>(false);
  readonly isSaving = input<boolean>(false);
  readonly preset = input<AgendaPlanPreset | null>(null);
  readonly focusTasks = input<readonly TareaEnfoque[]>([]);
  readonly routines = input<readonly RutinaDiaria[]>([]);
  readonly reminders = input<readonly Recordatorio[]>([]);
  readonly scheduledItems = input<readonly AgendaItem[]>([]);
  readonly focusMinutes = input<number>(25);
  readonly timeFormat = input<TimeFormat>('12h');
  readonly subtitle = input<string | null>(null);
  readonly viewTransitionName = input<string | null>(null);
  readonly managedClose = input<boolean>(false);

  readonly submitted = output<AgendaPlanSubmit>();
  readonly closeRequested = output<string>();

  readonly tipo = signal<TipoItemAgenda>('ENFOQUE');
  readonly sourceMode = signal<PlanSourceMode>('new');
  readonly draftTitle = signal<string>('');
  readonly selectedItemId = signal<string>('');
  readonly pomodorosEstimados = signal<number>(2);
  readonly seriesTotales = signal<number>(1);
  readonly diasSemana = signal<DiaSemana[]>([...TODOS_LOS_DIAS]);
  readonly scheduleInTimeline = signal<boolean>(true);
  readonly faseDia = signal<FaseDia>('MANANA');
  readonly horaProgramada = signal<string>('08:00');

  readonly tipoOptions: M3ButtonGroupOption[] = [
    { id: 'ENFOQUE', label: 'Enfoque' },
    { id: 'RUTINA', label: 'Hábito' },
    { id: 'RECORDATORIO', label: 'Recordatorio' },
  ];

  readonly sourceModeOptions = computed<M3ButtonGroupOption[]>(() => [
    { id: 'new', label: 'Crear nuevo', icon: 'add_circle' },
    {
      id: 'existing',
      label: 'Elegir existente',
      icon: 'checklist',
      disabled: this.existingItems().length === 0,
    },
  ]);

  readonly phaseOptions: M3ButtonGroupOption[] = [
    { id: 'MANANA', label: 'Mañana' },
    { id: 'TARDE', label: 'Tarde' },
    { id: 'NOCHE', label: 'Noche' },
  ];

  readonly activeTimePresets = computed(() => PHASE_TIME_PRESETS[this.faseDia()]);

  readonly existingItems = computed<readonly SelectableItemOption[]>(() => {
    const currentType = this.tipo();
    if (currentType === 'ENFOQUE') {
      return this.focusTasks().map((t) => ({
        id: t.id,
        label: t.titulo,
        meta: `${t.pomodorosCompletados ?? 0}/${t.pomodorosEstimados} ciclos`,
      }));
    }
    if (currentType === 'RUTINA') {
      return this.routines().map((r) => {
        const seriesLabel = r.seriesTotales === 1 ? '1 vez al día' : `${r.seriesTotales} series`;
        const daysLabel = formatDiasSemanaSummary(r.diasSemana);
        return {
          id: r.id,
          label: r.titulo,
          meta: daysLabel === 'Todos los días' ? seriesLabel : `${seriesLabel} · ${daysLabel}`,
        };
      });
    }
    return this.reminders().map((r) => ({
      id: r.id,
      label: r.titulo,
      meta: 'Pendiente',
    }));
  });

  readonly titleLabel = computed(() => {
    const current = this.tipo();
    if (current === 'ENFOQUE') return '¿En qué te vas a enfocar?';
    if (current === 'RUTINA') return 'Nombre del micro-hábito o rutina';
    return '¿Qué necesitas recordar?';
  });

  readonly titlePlaceholder = computed(() => {
    const current = this.tipo();
    if (current === 'ENFOQUE') return 'Ej. Revisar arquitectura, leer capítulo 3...';
    if (current === 'RUTINA') return 'Ej. Despertar 6:00 am, Calistenia, Tomar agua...';
    return 'Ej. Pagar la luz, comprar café...';
  });

  readonly effectiveSchedule = computed(() => {
    if (this.diaCerrado()) return false;
    return this.sourceMode() === 'existing' ? true : this.scheduleInTimeline();
  });

  readonly dialogHeadline = computed(
    () => this.preset()?.headline ?? 'Agregar al día'
  );

  readonly submitLabel = computed(() => {
    if (this.preset()?.headline) return 'Guardar horario';
    if (this.sourceMode() === 'existing') return 'Agendar bloque';
    if (this.effectiveSchedule()) return 'Crear y agendar';
    if (this.tipo() === 'ENFOQUE') return 'Guardar enfoque';
    if (this.tipo() === 'RUTINA') return 'Guardar hábito';
    return 'Guardar recordatorio';
  });

  readonly scheduleConflict = computed<ScheduleConflict | null>(() => {
    if (!this.effectiveSchedule()) return null;
    const exclude =
      this.sourceMode() === 'existing' && this.selectedItemId()
        ? { tipo: this.tipo(), itemId: this.selectedItemId() }
        : null;
    return detectScheduleConflict(
      this.horaProgramada(),
      this.tipo(),
      this.scheduledItems(),
      exclude
    );
  });

  readonly suggestedFreeTime = computed<string>(() => {
    const exclude =
      this.sourceMode() === 'existing' && this.selectedItemId()
        ? { tipo: this.tipo(), itemId: this.selectedItemId() }
        : null;
    return findNextAvailableTimeInPhase(
      this.faseDia(),
      this.scheduledItems(),
      this.tipo(),
      null,
      exclude
    );
  });

  readonly canSubmit = computed(() => {
    if (this.isSaving()) return false;
    const hourOk = !this.effectiveSchedule() || /^\d{2}:\d{2}$/.test(this.horaProgramada().trim());
    if (!hourOk) return false;
    if (this.scheduleConflict()?.severity === 'blocking') return false;

    if (this.sourceMode() === 'new') {
      return this.draftTitle().trim().length > 0;
    }
    return !this.diaCerrado() && this.selectedItemId().trim().length > 0;
  });

  constructor() {
    effect(() => {
      if (!this.open()) return;
      const incoming = this.preset();

      untracked(() => {
        const nextTipo = incoming?.tipo ?? 'ENFOQUE';
        const nextMode: PlanSourceMode = incoming?.mode ?? (incoming?.itemId ? 'existing' : 'new');
        const nextFase: FaseDia =
          incoming?.faseDia ?? (nextTipo === 'RUTINA' ? 'MANANA' : nextTipo === 'ENFOQUE' ? 'TARDE' : 'MANANA');
        const nextSchedule =
          typeof incoming?.scheduleInTimeline === 'boolean'
            ? incoming.scheduleInTimeline
            : !this.diaCerrado();

        this.tipo.set(nextTipo);
        this.sourceMode.set(nextMode);
        this.draftTitle.set('');
        this.pomodorosEstimados.set(2);
        this.seriesTotales.set(1);
        this.diasSemana.set([...TODOS_LOS_DIAS]);
        this.faseDia.set(nextFase);
        this.scheduleInTimeline.set(nextSchedule);

        let initialItemId = '';
        if (incoming?.itemId) {
          initialItemId = incoming.itemId;
        } else {
          initialItemId = this.existingItems()[0]?.id ?? '';
        }
        this.selectedItemId.set(initialItemId);

        const exclude =
          nextMode === 'existing' && initialItemId
            ? { tipo: nextTipo, itemId: initialItemId }
            : null;
        const preferredHour = incoming?.horaProgramada || DEFAULT_PHASE_HOURS[nextFase];
        const suggestedHour = incoming?.horaProgramada
          ? preferredHour
          : findNextAvailableTimeInPhase(
              nextFase,
              this.scheduledItems(),
              nextTipo,
              preferredHour,
              exclude
            );
        this.horaProgramada.set(suggestedHour);
      });
    });
  }

  onTipoChange(ids: string[]): void {
    const next = ids[0] as TipoItemAgenda | undefined;
    const current = this.tipo();
    if (!next || next === current) return;

    const direction = TIPO_ORDER[next] < TIPO_ORDER[current] ? 'backward' : 'forward';
    this.stageOverlay.runPeerSlide(
      direction,
      () => {
        this.tipo.set(next);
        const first = this.existingItems()[0];
        this.selectedItemId.set(first?.id ?? '');
        if (this.sourceMode() === 'existing' && !first) {
          this.sourceMode.set('new');
        }
      },
      this.planFormStage()?.nativeElement
    );
  }

  onSourceModeChange(ids: string[]): void {
    const next = ids[0] as PlanSourceMode | undefined;
    const current = this.sourceMode();
    if (!next || next === current) return;

    const direction = SOURCE_MODE_ORDER[next] < SOURCE_MODE_ORDER[current] ? 'backward' : 'forward';
    this.stageOverlay.runPeerSlide(
      direction,
      () => {
        this.sourceMode.set(next);
        if (next === 'existing' && !this.selectedItemId()) {
          this.selectedItemId.set(this.existingItems()[0]?.id ?? '');
        }
      },
      this.planFormStage()?.nativeElement
    );
  }

  onPhaseChange(ids: string[]): void {
    const fase = ids[0] as FaseDia | undefined;
    if (!fase) return;
    this.faseDia.set(fase);
    const exclude =
      this.sourceMode() === 'existing' && this.selectedItemId()
        ? { tipo: this.tipo(), itemId: this.selectedItemId() }
        : null;
    this.horaProgramada.set(
      findNextAvailableTimeInPhase(
        fase,
        this.scheduledItems(),
        this.tipo(),
        DEFAULT_PHASE_HOURS[fase],
        exclude
      )
    );
  }

  onHourChange(value: string): void {
    this.horaProgramada.set(value);
    const inferred = inferPhaseFromHour(value);
    if (inferred) {
      this.faseDia.set(inferred);
    }
  }

  applySuggestedFreeTime(): void {
    this.onHourChange(this.suggestedFreeTime());
  }

  formatTime(hhmm: string): string {
    return formatTimeDisplay(hhmm, this.timeFormat());
  }

  stepPomodoros(delta: number): void {
    this.pomodorosEstimados.update((v) => Math.min(8, Math.max(1, v + delta)));
  }

  stepSeries(delta: number): void {
    this.seriesTotales.update((v) => Math.min(12, Math.max(1, v + delta)));
  }

  onRequestClose(reason = 'cancel'): void {
    if (this.managedClose()) {
      this.closeRequested.emit(reason);
      return;
    }
    this.open.set(false);
  }

  onConfirm(): void {
    if (!this.canSubmit()) return;
    this.submitted.emit({
      mode: this.sourceMode(),
      tipo: this.tipo(),
      titulo: this.draftTitle().trim(),
      itemId: this.selectedItemId(),
      pomodorosEstimados: this.pomodorosEstimados(),
      seriesTotales: this.seriesTotales(),
      diasSemana: this.diasSemana(),
      scheduleInTimeline: this.effectiveSchedule(),
      faseDia: this.faseDia(),
      horaProgramada: this.horaProgramada().trim(),
    });
  }
}
