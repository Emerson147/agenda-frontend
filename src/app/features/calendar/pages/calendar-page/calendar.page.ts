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
import { Router } from '@angular/router';
import { Observable, finalize, switchMap } from 'rxjs';
import { StageOverlayService } from '../../../../core/dialog/stage-overlay.service';
import { AgendaItem, TipoItemAgenda } from '../../../../core/models/agenda.model';
import { AgendaService } from '../../../../core/services/agenda.service';
import { LayoutService } from '../../../../core/services/layout.service';
import { TareaEnfoqueService } from '../../../../core/services/tarea-enfoque.service';
import {
  M3ButtonComponent,
  M3FabComponent,
  M3LinearProgressComponent,
  M3SnackbarComponent,
} from '../../../../shared/ui';
import {
  AgendaPlanDialogComponent,
  AgendaPlanPreset,
  AgendaPlanSubmit,
} from '../../../agenda/components/agenda-plan-dialog/agenda-plan-dialog.component';
import {
  CalendarIntentionsCardComponent,
  IntentionQuickScheduleEvent,
} from '../../components/calendar-intentions-card/calendar-intentions-card.component';
import { CalendarRhythmCardComponent } from '../../components/calendar-rhythm-card/calendar-rhythm-card.component';
import {
  CalendarAddBlockEvent,
  CalendarMoveBlockEvent,
  CalendarWeekGridComponent,
} from '../../components/calendar-week-grid/calendar-week-grid.component';
import {
  CalendarWeekStateService,
  formatShortDateLabel,
} from '../../services/calendar-week-state.service';

type CalendarVtSource = 'desktop-add' | 'fab' | null;

@Component({
  selector: 'app-calendar-page',
  standalone: true,
  imports: [
    M3ButtonComponent,
    M3FabComponent,
    M3LinearProgressComponent,
    M3SnackbarComponent,
    AgendaPlanDialogComponent,
    CalendarWeekGridComponent,
    CalendarIntentionsCardComponent,
    CalendarRhythmCardComponent,
  ],
  templateUrl: './calendar.page.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    class: 'flex flex-col w-full min-h-full',
  },
})
export class CalendarPage {
  private readonly destroyRef = inject(DestroyRef);
  private readonly cdr = inject(ChangeDetectorRef);
  private readonly router = inject(Router);
  private readonly stageOverlay = inject(StageOverlayService);
  readonly calendarState = inject(CalendarWeekStateService);
  readonly agendaService = inject(AgendaService);
  readonly tareaService = inject(TareaEnfoqueService);
  readonly layoutService = inject(LayoutService);

  readonly isPlanDialogOpen = signal(false);
  readonly planPreset = signal<AgendaPlanPreset | null>(null);
  readonly targetDateIso = signal<string>(this.calendarState.selectedDayIso());
  readonly isSavingPlan = signal(false);

  readonly snackbarOpen = signal(false);
  readonly snackbarMessage = signal('');

  readonly activeVtSource = signal<CalendarVtSource>(null);

  readonly desktopAddVtName = computed(() =>
    this.activeVtSource() === 'desktop-add' && !this.isPlanDialogOpen() ? 'dialog-transform' : null
  );
  readonly desktopAddInvisible = computed(
    () => this.activeVtSource() === 'desktop-add' && this.isPlanDialogOpen()
  );
  readonly fabVtName = computed(() =>
    this.activeVtSource() === 'fab' && !this.isPlanDialogOpen() ? 'dialog-transform' : null
  );
  readonly fabInvisible = computed(
    () => this.activeVtSource() === 'fab' && this.isPlanDialogOpen()
  );
  readonly planDialogVtName = computed(() =>
    this.activeVtSource() !== null && this.isPlanDialogOpen() ? 'dialog-transform' : null
  );
  readonly planDialogManagedClose = computed(() => this.activeVtSource() !== null);

  readonly isDockMode = computed(
    () => this.layoutService.effectiveNavigationStyle() === 'Dock'
  );

  readonly fabPositionClass = computed(() =>
    this.isDockMode()
      ? 'lg:hidden fixed z-30 bottom-[calc(6.25rem+env(safe-area-inset-bottom))] end-4 sm:end-6 transition-[bottom,right] duration-m3-short4 ease-m3-spring-fast-spatial'
      : 'lg:hidden fixed z-30 bottom-6 end-6 transition-[bottom,right] duration-m3-short4 ease-m3-spring-fast-spatial'
  );

  readonly selectedDayLabel = computed(() =>
    formatShortDateLabel(this.calendarState.selectedDayIso())
  );

  readonly targetDayLabel = computed(() => formatShortDateLabel(this.targetDateIso()));

  readonly targetDayClosed = computed(() => {
    const match = this.calendarState.weekDays().find((d) => d.iso === this.targetDateIso());
    return Boolean(match?.diaCerrado);
  });

  readonly targetDayScheduledItems = computed<readonly AgendaItem[]>(() => {
    const match = this.calendarState.weekDays().find((d) => d.iso === this.targetDateIso());
    return match?.items ?? [];
  });

  constructor() {
    this.calendarState.loadWeek().pipe(takeUntilDestroyed(this.destroyRef)).subscribe();
    this.agendaService.loadAll().pipe(takeUntilDestroyed(this.destroyRef)).subscribe();
    this.tareaService.cargarTareas().pipe(takeUntilDestroyed(this.destroyRef)).subscribe();
  }

  shiftWeek(deltaWeeks: number): void {
    this.calendarState
      .shiftWeek(deltaWeeks)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe();
  }

  goToCurrentWeek(): void {
    this.calendarState
      .goToCurrentWeek()
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe();
  }

  onSelectDay(isoDate: string): void {
    this.calendarState.selectDay(isoDate);
  }

  openDesktopAddDialog(): void {
    this.openDialogWithContainerTransform('desktop-add', this.calendarState.selectedDayIso(), {
      tipo: 'ENFOQUE',
      mode: 'new',
      scheduleInTimeline: true,
    });
  }

  openFabDialog(): void {
    this.openDialogWithContainerTransform('fab', this.calendarState.selectedDayIso(), {
      tipo: 'ENFOQUE',
      mode: 'new',
      scheduleInTimeline: true,
    });
  }

  openAddForDay(event: CalendarAddBlockEvent, tipo: TipoItemAgenda = 'ENFOQUE'): void {
    const day = this.calendarState.weekDays().find((d) => d.iso === event.fecha);
    if (day?.diaCerrado) {
      this.showNotice('Esta jornada ya está cerrada.');
      return;
    }

    this.calendarState.selectDay(event.fecha);
    this.targetDateIso.set(event.fecha);
    this.activeVtSource.set(null);
    this.planPreset.set({
      tipo,
      mode: 'new',
      faseDia: event.faseDia,
      scheduleInTimeline: true,
    });
    this.isPlanDialogOpen.set(true);
  }

  onMoveBlock(event: CalendarMoveBlockEvent): void {
    if (this.calendarState.isMutating()) return;
    this.calendarState
      .moveBlock(event.sourceFecha, event.targetFecha, event.item, event.targetFase)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe((result) => {
        if (result.message) {
          this.showNotice(result.message);
        }
      });
  }

  onReplicateSelectedDay(): void {
    if (this.calendarState.isMutating()) return;
    const sourceIso = this.calendarState.selectedDayIso();
    this.calendarState
      .replicateDayToWeekdays(sourceIso)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe((result) => {
        if (result.message) {
          this.showNotice(result.message);
        }
      });
  }

  onScheduleExistingFromTray(event: IntentionQuickScheduleEvent): void {
    const day = this.calendarState.selectedDay();
    if (day.diaCerrado) {
      this.showNotice('Esta jornada ya está cerrada.');
      return;
    }

    this.targetDateIso.set(day.iso);
    this.activeVtSource.set(null);
    this.planPreset.set({
      tipo: event.tipo,
      mode: 'existing',
      itemId: event.itemId,
      scheduleInTimeline: true,
    });
    this.isPlanDialogOpen.set(true);
  }

  closePlanDialog(): void {
    if (!this.isPlanDialogOpen()) return;

    const source = this.activeVtSource();
    if (!source) {
      this.isPlanDialogOpen.set(false);
      return;
    }

    this.stageOverlay.runViewTransition(
      () => {
        this.isPlanDialogOpen.set(false);
      },
      () => {
        if (!this.isPlanDialogOpen() && this.activeVtSource() === source) {
          this.activeVtSource.set(null);
        }
      },
      { isExiting: true, rootClass: 'vt-dialog-close' }
    );
  }

  onPlanSubmitted(payload: AgendaPlanSubmit): void {
    if (this.isSavingPlan()) return;
    this.isSavingPlan.set(true);
    const fecha = this.targetDateIso();

    if (payload.mode === 'existing') {
      this.agendaService
        .planificarItem(
          payload.tipo,
          payload.itemId,
          payload.faseDia,
          payload.horaProgramada,
          fecha
        )
        .pipe(
          switchMap(() => this.calendarState.loadWeek()),
          finalize(() => this.isSavingPlan.set(false))
        )
        .subscribe({
          next: () => {
            this.closePlanDialog();
            this.showNotice(`Bloque agendado para ${formatShortDateLabel(fecha)}.`);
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
              payload.horaProgramada,
              fecha
            )
          ),
          switchMap(() => this.calendarState.loadWeek())
        )
      : create$;

    save$.pipe(finalize(() => this.isSavingPlan.set(false))).subscribe({
      next: () => {
        this.closePlanDialog();
        this.showNotice(
          payload.scheduleInTimeline
            ? `Creado y agendado para ${formatShortDateLabel(fecha)}.`
            : 'Guardado en tu bandeja.'
        );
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

  onUnscheduleBlock(event: { fecha: string; item: AgendaItem }): void {
    this.agendaService
      .desplanificarItem(event.item.tipo, event.item.itemId, event.fecha)
      .pipe(switchMap(() => this.calendarState.loadWeek()))
      .subscribe({
        next: () => this.showNotice('Bloque quitado del calendario.'),
        error: () => this.showNotice(this.agendaService.error() || 'No se pudo quitar el bloque.'),
      });
  }

  onOpenInAgenda(isoDate: string): void {
    this.agendaService.changeDate(isoDate).pipe(takeUntilDestroyed(this.destroyRef)).subscribe();
    void this.router.navigate(['/agenda']);
  }

  onFocusBlock(item: AgendaItem): void {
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

  private openDialogWithContainerTransform(
    source: 'desktop-add' | 'fab',
    isoDate: string,
    preset: AgendaPlanPreset
  ): void {
    const day = this.calendarState.weekDays().find((d) => d.iso === isoDate);
    if (day?.diaCerrado) {
      this.showNotice('Esta jornada ya está cerrada. Selecciona otro día para agendar.');
      return;
    }

    this.targetDateIso.set(isoDate);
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

  private showNotice(message: string): void {
    this.snackbarMessage.set(message);
    this.snackbarOpen.set(true);
  }
}
