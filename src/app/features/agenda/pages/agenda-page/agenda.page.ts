import {
  ChangeDetectionStrategy,
  ChangeDetectorRef,
  Component,
  DestroyRef,
  computed,
  inject,
  signal,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { Observable, finalize, switchMap } from 'rxjs';
import { StageOverlayService } from '../../../../core/dialog/stage-overlay.service';
import {
  AgendaItem,
  DiaSemana,
  Recordatorio,
  ReflexionDiaria,
  RutinaDiaria,
} from '../../../../core/models/agenda.model';
import {
  AgendaService,
  formatLocalIsoDate,
  shiftIsoDate,
} from '../../../../core/services/agenda.service';
import { LayoutService } from '../../../../core/services/layout.service';
import { PracticanteProfileService } from '../../../../core/services/practicante-profile.service';
import { TareaEnfoqueService } from '../../../../core/services/tarea-enfoque.service';
import {
  M3ButtonComponent,
  M3ButtonGroupComponent,
  M3ButtonGroupOption,
  M3DialogComponent,
  M3FabComponent,
  M3LinearProgressComponent,
  M3SnackbarComponent,
  M3TextFieldComponent,
} from '../../../../shared/ui';
import {
  AgendaPlanDialogComponent,
  AgendaPlanPreset,
  AgendaPlanSubmit,
} from '../../components/agenda-plan-dialog/agenda-plan-dialog.component';
import { AgendaRemindersCardComponent } from '../../components/agenda-reminders-card/agenda-reminders-card.component';
import { AgendaRoutinesCardComponent } from '../../components/agenda-routines-card/agenda-routines-card.component';
import { AgendaTimelineCardComponent } from '../../components/agenda-timeline-card/agenda-timeline-card.component';

export type AgendaMobileTab = 'FLOW' | 'ROUTINES' | 'REMINDERS';
type AgendaVtSource = 'fab' | 'desktop-add' | 'close-day' | null;

const DEFAULT_CLOSE_QUESTIONS: readonly string[] = [
  '¿Qué logré avanzar hoy con presencia?',
  '¿Qué distracción o bloqueo conviene despejar mañana?',
  '¿Cuál es la intención más importante para el próximo día?',
];

@Component({
  selector: 'app-agenda-page',
  standalone: true,
  imports: [
    FormsModule,
    M3ButtonComponent,
    M3ButtonGroupComponent,
    M3DialogComponent,
    M3FabComponent,
    M3LinearProgressComponent,
    M3SnackbarComponent,
    M3TextFieldComponent,
    AgendaPlanDialogComponent,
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
  private readonly cdr = inject(ChangeDetectorRef);
  private readonly router = inject(Router);
  private readonly stageOverlay = inject(StageOverlayService);
  readonly agendaService = inject(AgendaService);
  readonly tareaService = inject(TareaEnfoqueService);
  readonly profileService = inject(PracticanteProfileService);
  readonly layoutService = inject(LayoutService);

  private readonly todayIso = formatLocalIsoDate(new Date());

  readonly activeMobileTab = signal<AgendaMobileTab>('FLOW');
  readonly snackbarOpen = signal(false);
  readonly snackbarMessage = signal('');

  // Unified create + schedule dialog state
  readonly isPlanDialogOpen = signal(false);
  readonly planPreset = signal<AgendaPlanPreset | null>(null);
  readonly isSavingPlan = signal(false);

  // Close-day journal ritual dialog state
  readonly isCloseDayOpen = signal(false);
  readonly reflectionDrafts = signal<Record<string, string>>({});
  readonly isClosingDay = signal(false);
  readonly isCopyingSchedule = signal(false);

  // Container Transform ownership (strictly one element holds view-transition-name per snapshot)
  readonly activeVtSource = signal<AgendaVtSource>(null);

  readonly fabVtName = computed(() =>
    this.activeVtSource() === 'fab' && !this.isPlanDialogOpen() ? 'dialog-transform' : null
  );
  readonly fabInvisible = computed(
    () => this.activeVtSource() === 'fab' && this.isPlanDialogOpen()
  );
  readonly desktopAddVtName = computed(() =>
    this.activeVtSource() === 'desktop-add' && !this.isPlanDialogOpen() ? 'dialog-transform' : null
  );
  readonly desktopAddInvisible = computed(
    () => this.activeVtSource() === 'desktop-add' && this.isPlanDialogOpen()
  );
  readonly planDialogVtName = computed(() =>
    (this.activeVtSource() === 'fab' || this.activeVtSource() === 'desktop-add') &&
    this.isPlanDialogOpen()
      ? 'dialog-transform'
      : null
  );
  readonly planDialogManagedClose = computed(
    () => this.activeVtSource() === 'fab' || this.activeVtSource() === 'desktop-add'
  );

  readonly closeDayTriggerVtName = computed(() =>
    this.activeVtSource() === 'close-day' && !this.isCloseDayOpen() ? 'dialog-transform' : null
  );
  readonly closeDayTriggerInvisible = computed(
    () => this.activeVtSource() === 'close-day' && this.isCloseDayOpen()
  );
  readonly closeDayDialogVtName = computed(() =>
    this.activeVtSource() === 'close-day' && this.isCloseDayOpen() ? 'dialog-transform' : null
  );
  readonly closeDayManagedClose = computed(() => this.activeVtSource() === 'close-day');

  readonly isDockMode = computed(
    () => this.layoutService.effectiveNavigationStyle() === 'Dock'
  );

  readonly fabPositionClass = computed(() =>
    this.isDockMode()
      ? 'lg:hidden fixed z-30 bottom-[calc(6.25rem+env(safe-area-inset-bottom))] end-4 sm:end-6 transition-[bottom,right] duration-m3-short4 ease-m3-spring-fast-spatial'
      : 'lg:hidden fixed z-30 bottom-6 end-6 transition-[bottom,right] duration-m3-short4 ease-m3-spring-fast-spatial'
  );

  readonly mobileTabOptions = computed<M3ButtonGroupOption[]>(() => [
    {
      id: 'FLOW',
      label: 'Flujo',
      icon: 'view_agenda',
      badge: this.agendaService.agenda().items.length || null,
    },
    {
      id: 'ROUTINES',
      label: 'Hábitos',
      icon: 'repeat',
      badge: this.agendaService.rutinasForSelectedDate().length || null,
    },
    {
      id: 'REMINDERS',
      label: 'Pendientes',
      icon: 'checklist',
      badge: this.agendaService.pendingRecordatorios().length || null,
    },
  ]);

  readonly isTodaySelected = computed(() => this.agendaService.selectedDate() === this.todayIso);

  readonly greetingHeadline = computed(() => {
    const hour = new Date().getHours();
    const base =
      hour >= 5 && hour < 12
        ? 'Buenos días'
        : hour >= 12 && hour < 19
          ? 'Buenas tardes'
          : 'Buenas noches';
    const firstName = this.profileService.firstName();
    return firstName ? `${base}, ${firstName}` : base;
  });

  readonly dayProgress = computed(() => {
    const scheduled = this.agendaService.agenda().items;
    if (scheduled.length > 0) {
      const completed = scheduled.filter((item) => Boolean(item.completado)).length;
      const percent = Math.round((completed / scheduled.length) * 100);
      return { completed, total: scheduled.length, percent };
    }
    const routines = this.agendaService.rutinasForSelectedDate();
    const total = routines.length;
    const completed = routines.filter(
      (r) => (r.seriesCompletadasHoy ?? 0) >= r.seriesTotales
    ).length;
    const percent = total > 0 ? Math.round((completed / total) * 100) : 0;
    return { completed, total, percent };
  });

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

  readonly closeQuestions = computed<readonly string[]>(() => {
    const loaded = this.agendaService.preguntasCierre();
    return loaded.length > 0 ? loaded : DEFAULT_CLOSE_QUESTIONS;
  });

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

  openPlanDialog(preset?: AgendaPlanPreset): void {
    const wantsOnlyCreation = preset?.scheduleInTimeline === false;
    if (this.agendaService.diaCerrado() && !wantsOnlyCreation) {
      this.showNotice('Esta jornada ya está cerrada.');
      return;
    }

    this.activeVtSource.set(null);
    this.planPreset.set({ ...(preset ?? {}) });
    this.isPlanDialogOpen.set(true);
  }

  openDesktopAddDialog(): void {
    this.openPlanWithContainerTransform('desktop-add', {
      tipo: 'ENFOQUE',
      mode: 'new',
      scheduleInTimeline: true,
    });
  }

  openFabDialog(): void {
    const tab = this.activeMobileTab();
    const preset: AgendaPlanPreset =
      tab === 'ROUTINES'
        ? { tipo: 'RUTINA', mode: 'new', scheduleInTimeline: false }
        : tab === 'REMINDERS'
          ? { tipo: 'RECORDATORIO', mode: 'new', scheduleInTimeline: false }
          : { tipo: 'ENFOQUE', mode: 'new', scheduleInTimeline: true };

    this.openPlanWithContainerTransform('fab', preset);
  }

  private openPlanWithContainerTransform(
    source: 'fab' | 'desktop-add',
    preset: AgendaPlanPreset
  ): void {
    if (this.agendaService.diaCerrado()) {
      this.showNotice('Esta jornada ya está cerrada.');
      return;
    }

    this.planPreset.set(preset);
    this.activeVtSource.set(source);
    this.cdr.detectChanges();

    this.stageOverlay.runViewTransition(
      () => {
        this.isPlanDialogOpen.set(true);
      },
      undefined,
      { rootClass: 'vt-dialog-open' }
    );
  }

  closePlanDialog(): void {
    if (!this.isPlanDialogOpen()) return;

    const currentSource = this.activeVtSource();
    if (currentSource !== 'fab' && currentSource !== 'desktop-add') {
      this.isPlanDialogOpen.set(false);
      return;
    }

    this.stageOverlay.runViewTransition(
      () => {
        this.isPlanDialogOpen.set(false);
      },
      () => {
        if (!this.isPlanDialogOpen() && this.activeVtSource() === currentSource) {
          this.activeVtSource.set(null);
        }
      },
      { isExiting: true, rootClass: 'vt-dialog-close' }
    );
  }

  onPlanSubmitted(payload: AgendaPlanSubmit): void {
    if (this.isSavingPlan()) return;
    this.isSavingPlan.set(true);

    if (payload.mode === 'existing') {
      this.agendaService
        .planificarItem(payload.tipo, payload.itemId, payload.faseDia, payload.horaProgramada)
        .pipe(finalize(() => this.isSavingPlan.set(false)))
        .subscribe({
          next: () => {
            this.closePlanDialog();
            this.activeMobileTab.set('FLOW');
            this.showNotice('Bloque añadido a tu agenda.');
          },
          error: () => {
            this.showNotice(this.agendaService.error() || 'No se pudo planificar el bloque.');
          },
        });
      return;
    }

    const create$: Observable<{ id: string }> =
      payload.tipo === 'ENFOQUE'
        ? this.tareaService.crearTarea('me', payload.titulo, payload.pomodorosEstimados)
        : payload.tipo === 'RUTINA'
          ? this.agendaService.createRutina(
              payload.titulo,
              payload.seriesTotales,
              payload.diasSemana
            )
          : this.agendaService.createRecordatorio(payload.titulo);

    const save$: Observable<unknown> = payload.scheduleInTimeline
      ? create$.pipe(
          switchMap((created) =>
            this.agendaService.planificarItem(
              payload.tipo,
              created.id,
              payload.faseDia,
              payload.horaProgramada
            )
          )
        )
      : create$;

    save$.pipe(finalize(() => this.isSavingPlan.set(false))).subscribe({
      next: () => {
        this.closePlanDialog();
        if (payload.scheduleInTimeline) {
          this.activeMobileTab.set('FLOW');
          this.showNotice('Creado y agendado en tu flujo.');
          return;
        }
        if (payload.tipo === 'RUTINA') {
          this.activeMobileTab.set('ROUTINES');
          this.showNotice('Hábito diario guardado.');
        } else if (payload.tipo === 'RECORDATORIO') {
          this.activeMobileTab.set('REMINDERS');
          this.showNotice('Recordatorio guardado.');
        } else {
          this.showNotice('Enfoque añadido a tu Santuario.');
        }
      },
      error: () => {
        const msg =
          this.agendaService.error() ||
          this.tareaService.error() ||
          'No se pudo guardar el bloque.';
        this.showNotice(msg);
      },
    });
  }

  onUnscheduleItem(item: AgendaItem): void {
    this.agendaService.desplanificarItem(item.tipo, item.itemId).subscribe({
      next: () => this.showNotice('Bloque quitado de la agenda.'),
      error: () => this.showNotice(this.agendaService.error() || 'No se pudo quitar el bloque.'),
    });
  }

  onCopyPreviousSchedule(): void {
    if (this.isCopyingSchedule() || this.agendaService.diaCerrado()) return;
    this.isCopyingSchedule.set(true);
    this.agendaService
      .copyScheduleFromPreviousDay()
      .pipe(finalize(() => this.isCopyingSchedule.set(false)))
      .subscribe({
        next: (copiedCount) => {
          if (copiedCount > 0) {
            this.showNotice(
              copiedCount === 1
                ? 'Se copió 1 bloque de tu horario anterior.'
                : `Se copiaron ${copiedCount} bloques de tu horario anterior.`
            );
          } else {
            this.showNotice('No hay un horario previo en los últimos 7 días para copiar.');
          }
        },
        error: () => {
          this.showNotice(this.agendaService.error() || 'No se pudo copiar el horario anterior.');
        },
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

  onCompleteReminder(id: string): void {
    this.agendaService.completeRecordatorio(id).subscribe({
      next: () => this.showNotice('Recordatorio completado.'),
      error: () =>
        this.showNotice(this.agendaService.error() || 'No se pudo completar el recordatorio.'),
    });
  }

  onReopenReminder(id: string): void {
    this.agendaService.reopenRecordatorio(id).subscribe({
      next: () => this.showNotice('Recordatorio marcado como pendiente.'),
      error: () =>
        this.showNotice(this.agendaService.error() || 'No se pudo reabrir el recordatorio.'),
    });
  }

  onEditReminder(payload: { id: string; titulo: string }): void {
    this.agendaService.updateRecordatorio(payload.id, payload.titulo).subscribe({
      next: () => this.showNotice('Recordatorio actualizado.'),
      error: () =>
        this.showNotice(this.agendaService.error() || 'No se pudo actualizar el recordatorio.'),
    });
  }

  onDeleteReminder(id: string): void {
    this.agendaService.deleteRecordatorio(id).subscribe({
      next: () => this.showNotice('Recordatorio eliminado.'),
      error: () =>
        this.showNotice(this.agendaService.error() || 'No se pudo eliminar el recordatorio.'),
    });
  }

  onQuickPlanReminder(reminder: Recordatorio): void {
    this.openPlanDialog({
      tipo: 'RECORDATORIO',
      mode: 'existing',
      itemId: reminder.id,
      faseDia: 'MANANA',
      scheduleInTimeline: true,
    });
  }

  onEditRoutine(payload: {
    id: string;
    titulo: string;
    seriesTotales: number;
    diasSemana: DiaSemana[];
  }): void {
    this.agendaService
      .updateRutina(payload.id, payload.titulo, payload.seriesTotales, payload.diasSemana)
      .subscribe({
        next: () => this.showNotice('Hábito actualizado.'),
        error: () =>
          this.showNotice(this.agendaService.error() || 'No se pudo actualizar el hábito.'),
      });
  }

  onMarkRoutineSeries(id: string): void {
    this.agendaService.markRutinaSeries(id).subscribe({
      next: () => this.showNotice('Serie registrada para hoy.'),
      error: () => this.showNotice(this.agendaService.error() || 'No se pudo registrar la serie.'),
    });
  }

  onUnmarkRoutineSeries(id: string): void {
    this.agendaService.unmarkRutinaSeries(id).subscribe({
      next: () => this.showNotice('Última serie deshecha.'),
      error: () => this.showNotice(this.agendaService.error() || 'No se pudo deshacer la serie.'),
    });
  }

  onDeleteRoutine(id: string): void {
    this.agendaService.deleteRutina(id).subscribe({
      next: () => this.showNotice('Rutina eliminada.'),
      error: () => this.showNotice(this.agendaService.error() || 'No se pudo eliminar la rutina.'),
    });
  }

  onQuickPlanRoutine(rutina: RutinaDiaria): void {
    this.openPlanDialog({
      tipo: 'RUTINA',
      mode: 'existing',
      itemId: rutina.id,
      faseDia: 'MANANA',
      scheduleInTimeline: true,
    });
  }

  openCloseDayDialog(): void {
    if (this.agendaService.diaCerrado()) return;
    this.reflectionDrafts.set({});
    this.agendaService
      .loadPreguntasCierre()
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe();

    this.activeVtSource.set('close-day');
    this.cdr.detectChanges();

    this.stageOverlay.runViewTransition(
      () => {
        this.isCloseDayOpen.set(true);
      },
      undefined,
      { rootClass: 'vt-dialog-open' }
    );
  }

  closeCloseDayDialog(): void {
    if (!this.isCloseDayOpen()) return;

    if (this.activeVtSource() !== 'close-day') {
      this.isCloseDayOpen.set(false);
      return;
    }

    this.stageOverlay.runViewTransition(
      () => {
        this.isCloseDayOpen.set(false);
      },
      () => {
        if (!this.isCloseDayOpen() && this.activeVtSource() === 'close-day') {
          this.activeVtSource.set(null);
        }
      },
      { isExiting: true, rootClass: 'vt-dialog-close' }
    );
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
        this.closeCloseDayDialog();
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
