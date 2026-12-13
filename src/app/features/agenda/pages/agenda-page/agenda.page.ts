import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  computed,
  inject,
  signal,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import {
  AgendaItem,
  FaseDia,
  Recordatorio,
  ReflexionDiaria,
  RutinaDiaria,
  TipoItemAgenda,
} from '../../../../core/models/agenda.model';
import {
  AgendaService,
  formatLocalIsoDate,
  shiftIsoDate,
} from '../../../../core/services/agenda.service';
import { PracticanteProfileService } from '../../../../core/services/practicante-profile.service';
import { TareaEnfoqueService } from '../../../../core/services/tarea-enfoque.service';
import {
  M3ButtonComponent,
  M3ButtonGroupComponent,
  M3ButtonGroupOption,
  M3DialogComponent,
  M3SnackbarComponent,
  M3TextFieldComponent,
} from '../../../../shared/ui';
import { AgendaRemindersCardComponent } from '../../components/agenda-reminders-card/agenda-reminders-card.component';
import { AgendaRoutinesCardComponent } from '../../components/agenda-routines-card/agenda-routines-card.component';
import { AgendaTimelineCardComponent } from '../../components/agenda-timeline-card/agenda-timeline-card.component';

export type AgendaMobileTab = 'FLOW' | 'ROUTINES' | 'REMINDERS';

const DEFAULT_CLOSE_QUESTIONS: readonly string[] = [
  '¿Qué logré avanzar hoy con presencia?',
  '¿Qué distracción o bloqueo conviene despejar mañana?',
  '¿Cuál es la intención más importante para el próximo día?',
];

const DEFAULT_PHASE_HOURS: Record<FaseDia, string> = {
  MANANA: '09:00',
  TARDE: '14:00',
  NOCHE: '20:00',
};

interface PlanSelectableItem {
  readonly id: string;
  readonly label: string;
}

@Component({
  selector: 'app-agenda-page',
  standalone: true,
  imports: [
    FormsModule,
    M3ButtonComponent,
    M3ButtonGroupComponent,
    M3DialogComponent,
    M3SnackbarComponent,
    M3TextFieldComponent,
    AgendaTimelineCardComponent,
    AgendaRoutinesCardComponent,
    AgendaRemindersCardComponent,
  ],
  templateUrl: './agenda.page.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    class: 'flex flex-col w-full min-h-full',
  },
})
export class AgendaPage {
  private readonly destroyRef = inject(DestroyRef);
  private readonly router = inject(Router);
  readonly agendaService = inject(AgendaService);
  readonly tareaService = inject(TareaEnfoqueService);
  readonly profileService = inject(PracticanteProfileService);

  private readonly todayIso = formatLocalIsoDate(new Date());

  readonly activeMobileTab = signal<AgendaMobileTab>('FLOW');
  readonly snackbarOpen = signal(false);
  readonly snackbarMessage = signal('');

  // Planificar bloque dialog state
  readonly isPlanDialogOpen = signal(false);
  readonly planType = signal<TipoItemAgenda>('ENFOQUE');
  readonly planItemId = signal<string>('');
  readonly planPhase = signal<FaseDia>('MANANA');
  readonly planHour = signal<string>('09:00');
  readonly isSavingPlan = signal(false);

  // Cerrar día dialog state
  readonly isCloseDayOpen = signal(false);
  readonly reflectionDrafts = signal<Record<string, string>>({});
  readonly isClosingDay = signal(false);

  readonly planTypeOptions: M3ButtonGroupOption[] = [
    { id: 'ENFOQUE', label: 'Enfoque', icon: 'psychology' },
    { id: 'RECORDATORIO', label: 'Recordatorio', icon: 'task_alt' },
    { id: 'RUTINA', label: 'Rutina', icon: 'repeat' },
  ];

  readonly planPhaseOptions: M3ButtonGroupOption[] = [
    { id: 'MANANA', label: 'Mañana', icon: 'wb_twilight' },
    { id: 'TARDE', label: 'Tarde', icon: 'wb_sunny' },
    { id: 'NOCHE', label: 'Noche', icon: 'bedtime' },
  ];

  readonly mobileTabOptions = computed<M3ButtonGroupOption[]>(() => [
    {
      id: 'FLOW',
      label: 'Flujo',
      icon: 'view_agenda',
      badge: this.agendaService.agenda().items.length || null,
    },
    {
      id: 'ROUTINES',
      label: 'Rutinas',
      icon: 'repeat',
      badge: this.agendaService.rutinas().length || null,
    },
    {
      id: 'REMINDERS',
      label: 'Pendientes',
      icon: 'checklist',
      badge: this.agendaService.pendingRecordatorios().length || null,
    },
  ]);

  readonly isTodaySelected = computed(() => this.agendaService.selectedDate() === this.todayIso);

  readonly formattedSelectedDate = computed(() => {
    const iso = this.agendaService.selectedDate();
    const [y, m, d] = iso.split('-').map(Number);
    const date = new Date(y, (m || 1) - 1, d || 1);
    const shortText = date.toLocaleDateString('es-ES', {
      weekday: 'short',
      day: 'numeric',
      month: 'short',
    });
    const capitalized = shortText.charAt(0).toUpperCase() + shortText.slice(1);
    if (iso === this.todayIso) return `Hoy · ${capitalized}`;
    if (iso === shiftIsoDate(this.todayIso, 1)) return `Mañana · ${capitalized}`;
    if (iso === shiftIsoDate(this.todayIso, -1)) return `Ayer · ${capitalized}`;
    return capitalized;
  });

  readonly availablePlanItems = computed<readonly PlanSelectableItem[]>(() => {
    const tipo = this.planType();
    if (tipo === 'ENFOQUE') {
      return this.tareaService.tareasPendientes().map((t) => ({ id: t.id, label: t.titulo }));
    }
    if (tipo === 'RUTINA') {
      return this.agendaService.rutinas().map((r) => ({ id: r.id, label: r.titulo }));
    }
    return this.agendaService.pendingRecordatorios().map((r) => ({ id: r.id, label: r.titulo }));
  });

  readonly closeQuestions = computed<readonly string[]>(() => {
    const loaded = this.agendaService.preguntasCierre();
    return loaded.length > 0 ? loaded : DEFAULT_CLOSE_QUESTIONS;
  });

  readonly canConfirmPlan = computed(
    () =>
      !this.agendaService.diaCerrado() &&
      !this.isSavingPlan() &&
      this.planItemId().trim().length > 0 &&
      /^\d{2}:\d{2}$/.test(this.planHour().trim())
  );

  readonly canConfirmCloseDay = computed(() => {
    if (this.isClosingDay() || this.agendaService.diaCerrado()) return false;
    const drafts = this.reflectionDrafts();
    return this.closeQuestions().some((q) => (drafts[q] ?? '').trim().length > 0);
  });

  constructor() {
    this.agendaService.loadAll().pipe(takeUntilDestroyed(this.destroyRef)).subscribe();
    this.tareaService.cargarTareas().pipe(takeUntilDestroyed(this.destroyRef)).subscribe();
  }

  onMobileTabChange(ids: string[]): void {
    const tab = ids[0] as AgendaMobileTab | undefined;
    if (tab) {
      this.activeMobileTab.set(tab);
    }
  }

  shiftDate(deltaDays: number): void {
    const nextDate = shiftIsoDate(this.agendaService.selectedDate(), deltaDays);
    this.agendaService.changeDate(nextDate).pipe(takeUntilDestroyed(this.destroyRef)).subscribe();
  }

  goToToday(): void {
    if (this.isTodaySelected()) return;
    this.agendaService
      .changeDate(this.todayIso)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe();
  }

  openPlanDialog(preset?: { tipo: TipoItemAgenda; itemId?: string }): void {
    if (this.agendaService.diaCerrado()) {
      this.showNotice('Esta jornada ya está cerrada.');
      return;
    }

    const tipo = preset?.tipo ?? 'ENFOQUE';
    this.planType.set(tipo);
    this.planPhase.set(tipo === 'RUTINA' ? 'NOCHE' : tipo === 'ENFOQUE' ? 'TARDE' : 'MANANA');
    this.planHour.set(DEFAULT_PHASE_HOURS[this.planPhase()]);

    if (preset?.itemId) {
      this.planItemId.set(preset.itemId);
    } else {
      const first = this.availablePlanItems()[0];
      this.planItemId.set(first?.id ?? '');
    }

    this.isPlanDialogOpen.set(true);
  }

  onPlanTypeChange(ids: string[]): void {
    const tipo = ids[0] as TipoItemAgenda | undefined;
    if (!tipo) return;
    this.planType.set(tipo);
    const first = this.availablePlanItems()[0];
    this.planItemId.set(first?.id ?? '');
  }

  onPlanPhaseChange(ids: string[]): void {
    const fase = ids[0] as FaseDia | undefined;
    if (!fase) return;
    this.planPhase.set(fase);
    this.planHour.set(DEFAULT_PHASE_HOURS[fase]);
  }

  confirmPlan(): void {
    if (!this.canConfirmPlan()) return;
    this.isSavingPlan.set(true);

    this.agendaService
      .planificarItem(this.planType(), this.planItemId(), this.planPhase(), this.planHour().trim())
      .subscribe({
        next: () => {
          this.isSavingPlan.set(false);
          this.isPlanDialogOpen.set(false);
          this.activeMobileTab.set('FLOW');
          this.showNotice('Bloque añadido a tu agenda.');
        },
        error: () => {
          this.isSavingPlan.set(false);
          this.showNotice(this.agendaService.error() || 'No se pudo planificar el bloque.');
        },
      });
  }

  onUnscheduleItem(item: AgendaItem): void {
    this.agendaService.desplanificarItem(item.tipo, item.itemId).subscribe({
      next: () => this.showNotice('Bloque quitado de la agenda.'),
      error: () => this.showNotice(this.agendaService.error() || 'No se pudo quitar el bloque.'),
    });
  }

  onFocusScheduledItem(item: AgendaItem): void {
    const matched = this.tareaService.tareas().find((t) => t.id === item.itemId);
    if (matched) {
      this.tareaService.seleccionarTarea(matched);
    } else {
      this.tareaService.seleccionarTarea({
        id: item.itemId,
        titulo: item.titulo,
        pomodorosEstimados: item.pomodorosEstimados ?? 2,
        pomodorosCompletados: item.pomodorosCompletados ?? 0,
        completada: false,
      });
    }
    void this.router.navigate(['/sanctuary']);
  }

  onCreateReminder(titulo: string): void {
    this.agendaService.createRecordatorio(titulo).subscribe({
      next: () => this.showNotice('Recordatorio guardado.'),
      error: () => this.showNotice(this.agendaService.error() || 'No se pudo guardar el recordatorio.'),
    });
  }

  onCompleteReminder(id: string): void {
    this.agendaService.completeRecordatorio(id).subscribe({
      next: () => this.showNotice('Recordatorio completado.'),
      error: () => this.showNotice(this.agendaService.error() || 'No se pudo completar el recordatorio.'),
    });
  }

  onQuickPlanReminder(reminder: Recordatorio): void {
    this.openPlanDialog({ tipo: 'RECORDATORIO', itemId: reminder.id });
  }

  onCreateRoutine(payload: { titulo: string; seriesTotales: number }): void {
    this.agendaService.createRutina(payload.titulo, payload.seriesTotales).subscribe({
      next: () => this.showNotice('Rutina diaria creada.'),
      error: () => this.showNotice(this.agendaService.error() || 'No se pudo crear la rutina.'),
    });
  }

  onMarkRoutineSeries(id: string): void {
    this.agendaService.markRutinaSeries(id).subscribe({
      next: () => this.showNotice('Serie registrada para hoy.'),
      error: () => this.showNotice(this.agendaService.error() || 'No se pudo registrar la serie.'),
    });
  }

  onDeleteRoutine(id: string): void {
    this.agendaService.deleteRutina(id).subscribe({
      next: () => this.showNotice('Rutina eliminada.'),
      error: () => this.showNotice(this.agendaService.error() || 'No se pudo eliminar la rutina.'),
    });
  }

  onQuickPlanRoutine(rutina: RutinaDiaria): void {
    this.openPlanDialog({ tipo: 'RUTINA', itemId: rutina.id });
  }

  openCloseDayDialog(): void {
    if (this.agendaService.diaCerrado()) return;
    this.reflectionDrafts.set({});
    this.agendaService
      .loadPreguntasCierre()
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe();
    this.isCloseDayOpen.set(true);
  }

  getReflectionDraft(pregunta: string): string {
    return this.reflectionDrafts()[pregunta] ?? '';
  }

  updateReflection(pregunta: string, respuesta: string): void {
    this.reflectionDrafts.update((current) => ({ ...current, [pregunta]: respuesta }));
  }

  confirmCloseDay(): void {
    if (!this.canConfirmCloseDay()) return;

    const drafts = this.reflectionDrafts();
    const reflexiones: ReflexionDiaria[] = this.closeQuestions()
      .map((pregunta) => ({ pregunta, respuesta: (drafts[pregunta] ?? '').trim() }))
      .filter((entry) => entry.respuesta.length > 0);

    if (reflexiones.length === 0) return;

    this.isClosingDay.set(true);
    this.agendaService.cerrarDia(reflexiones).subscribe({
      next: () => {
        this.isClosingDay.set(false);
        this.isCloseDayOpen.set(false);
        this.showNotice('Jornada cerrada con serenidad.');
      },
      error: () => {
        this.isClosingDay.set(false);
        this.showNotice(this.agendaService.error() || 'No se pudo cerrar la jornada.');
      },
    });
  }

  private showNotice(message: string): void {
    this.snackbarMessage.set(message);
    this.snackbarOpen.set(true);
  }
}
