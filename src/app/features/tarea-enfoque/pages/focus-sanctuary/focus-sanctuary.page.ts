import { DOCUMENT } from '@angular/common';
import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  OnDestroy,
  computed,
  effect,
  inject,
  signal,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { SessionSoundCue, playSessionSound } from '../../../../core/audio/session-sound.util';
import { StageOverlayService } from '../../../../core/dialog/stage-overlay.service';
import { showSessionDesktopNotification } from '../../../../core/notifications/session-notification.util';
import { Idea, TipoConversionIdea } from '../../../../core/models/idea.model';
import { TareaEnfoque } from '../../../../core/models/tarea-enfoque.model';
import { AgendaService } from '../../../../core/services/agenda.service';
import { IdeaInboxService } from '../../../../core/services/idea-inbox.service';
import { LayoutService } from '../../../../core/services/layout.service';
import { PracticanteProfileService } from '../../../../core/services/practicante-profile.service';
import { TareaEnfoqueService } from '../../../../core/services/tarea-enfoque.service';
import { formatTimeDisplay } from '../../../../core/utils/time-format.util';
import {
  M3ButtonComponent,
  M3ButtonGroupComponent,
  M3ButtonGroupOption,
  M3CardComponent,
  M3SnackbarComponent,
} from '../../../../shared/ui';
import {
  FocusIdeasCardComponent,
  IdeaConversionSelection,
} from '../../components/focus-ideas-card/focus-ideas-card.component';
import { FocusTaskCardComponent } from '../../components/focus-task-card/focus-task-card.component';
import { FocusTimerRingComponent } from '../../components/focus-timer-ring/focus-timer-ring.component';
import {
  CycleMode,
  resolveNextCycleTransition,
  resolveRecoveredCycleMode,
  resolveStartActionLabel,
} from '../../utils/pomodoro-cadence.util';

export type { CycleMode };

@Component({
  selector: 'app-focus-sanctuary',
  standalone: true,
  imports: [
    M3CardComponent,
    M3ButtonComponent,
    M3ButtonGroupComponent,
    M3SnackbarComponent,
    FocusTimerRingComponent,
    FocusTaskCardComponent,
    FocusIdeasCardComponent,
  ],
  templateUrl: './focus-sanctuary.page.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    class: 'flex flex-col w-full min-h-full',
    '(window:keydown)': 'onWindowKeydown($event)',
  },
})
export class FocusSanctuaryPage implements OnDestroy {
  private readonly document = inject(DOCUMENT);
  private readonly destroyRef = inject(DestroyRef);
  private readonly stageOverlay = inject(StageOverlayService);
  readonly layoutService = inject(LayoutService);
  readonly profileService = inject(PracticanteProfileService);
  readonly tareaService = inject(TareaEnfoqueService);
  readonly ideaService = inject(IdeaInboxService);
  private readonly agendaService = inject(AgendaService);

  readonly activeMode = signal<CycleMode>('FOCUS');
  readonly timeLeft = signal<number>(this.layoutService.focusMinutes() * 60);
  readonly maxTime = signal<number>(this.layoutService.focusMinutes() * 60);
  readonly tituloTarea = signal<string>('');
  readonly estimatedCycles = signal<number>(2);
  readonly focusValidationError = signal<string | null>(null);
  readonly hasCustomDuration = signal<boolean>(false);
  readonly sessionFocusCount = signal<number>(0);
  readonly zenMode = signal<boolean>(false);
  private readonly previousTaskBeforeNew = signal<TareaEnfoque | null>(null);

  readonly snackbarOpen = signal<boolean>(false);
  readonly snackbarMessage = signal<string>('');

  private readonly now = signal<Date>(new Date());
  private readonly initialDocumentTitle = this.document.title || 'Santuario de Enfoque';
  private timerInterval: ReturnType<typeof setInterval> | null = null;
  private cycleEndsAtMs: number | null = null;

  readonly cycleModeOptions = computed<M3ButtonGroupOption[]>(() => [
    { id: 'FOCUS', label: `Enfoque · ${this.layoutService.focusMinutes()}m` },
    { id: 'SHORT_BREAK', label: `Corta · ${this.layoutService.shortBreakMinutes()}m` },
    { id: 'LONG_BREAK', label: `Larga · ${this.layoutService.longBreakMinutes()}m` },
  ]);

  readonly canCancelNew = computed(
    () => !this.tareaService.tareaActiva() && this.previousTaskBeforeNew() !== null
  );

  readonly estimatedEndLabel = computed(() => {
    const remainingSec = Math.max(0, Math.floor(this.timeLeft()));
    if (remainingSec <= 0) return null;
    const endDate = new Date(Date.now() + remainingSec * 1000);
    const hh = String(endDate.getHours()).padStart(2, '0');
    const mm = String(endDate.getMinutes()).padStart(2, '0');
    return formatTimeDisplay(`${hh}:${mm}`, this.layoutService.timeFormat());
  });

  readonly modeCaption = computed(() => {
    const mode = this.activeMode();
    if (mode === 'SHORT_BREAK') return 'Pausa consciente';
    if (mode === 'LONG_BREAK') return 'Reposo profundo';
    return 'Respiración constante';
  });

  readonly startActionLabel = computed(() => resolveStartActionLabel(this.activeMode()));

  readonly completedCycles = computed(
    () => this.tareaService.tareaActiva()?.pomodorosCompletados ?? 0
  );

  readonly phaseLabel = computed(() => {
    const active = this.tareaService.tareaActiva();
    if (!active) return 'Sin intención seleccionada';
    const total = Math.max(1, active.pomodorosEstimados);
    const done = active.pomodorosCompletados ?? 0;
    const current = Math.min(total, done + 1);
    return `Ciclo ${String(current).padStart(2, '0')} de ${String(total).padStart(2, '0')}`;
  });

  readonly formattedDate = computed(() => {
    const raw = this.now().toLocaleDateString('es-ES', {
      weekday: 'long',
      day: 'numeric',
      month: 'long',
    });
    return raw.charAt(0).toUpperCase() + raw.slice(1);
  });

  readonly circadianPhase = computed(() => {
    const hour = this.now().getHours();
    if (hour >= 5 && hour < 12) return 'Silencio matutino';
    if (hour >= 12 && hour < 18) return 'Flujo diurno';
    if (hour >= 18 && hour < 22) return 'Ocaso sereno';
    return 'Reposo nocturno';
  });

  constructor() {
    // Sync form inputs whenever the active focus task changes.
    effect(() => {
      const active = this.tareaService.tareaActiva();
      if (active) {
        this.tituloTarea.set(active.titulo);
        this.estimatedCycles.set(Math.max(1, active.pomodorosEstimados));
      }
    });

    // Keep idle timer synchronized with LayoutService session preferences.
    effect(() => {
      const defaultSeconds = this.getDefaultDurationSeconds(this.activeMode());
      if (!this.tareaService.isPomodoroActivo() && !this.hasCustomDuration()) {
        this.maxTime.set(defaultSeconds);
        this.timeLeft.set(defaultSeconds);
      }
    });

    // Reflect live remaining time in browser tab title when active and enabled.
    effect(() => {
      const isRunning = this.tareaService.isPomodoroActivo();
      const showInTab = this.layoutService.showTimerInTitle();
      if (!isRunning || !showInTab) {
        this.document.title = this.initialDocumentTitle;
        return;
      }

      const total = Math.max(0, Math.floor(this.timeLeft()));
      const mins = String(Math.floor(total / 60)).padStart(2, '0');
      const secs = String(total % 60).padStart(2, '0');
      const phase =
        this.activeMode() === 'FOCUS'
          ? 'Enfoque'
          : this.activeMode() === 'LONG_BREAK'
            ? 'Pausa larga'
            : 'Pausa corta';
      this.document.title = `${mins}:${secs} · ${phase} · Santuario`;
    });

    // Resync wall-clock countdown immediately when returning from a throttled background tab.
    const onVisibilityChange = () => {
      if (!this.document.hidden && this.tareaService.isPomodoroActivo()) {
        this.syncRemainingFromClock();
      }
    };
    this.document.addEventListener('visibilitychange', onVisibilityChange);
    this.destroyRef.onDestroy(() => {
      this.document.removeEventListener('visibilitychange', onVisibilityChange);
    });

    // Hydrate real backend state: pending tasks, F5-safe active cycle, and ideas inbox.
    this.tareaService.cargarTareas().pipe(takeUntilDestroyed(this.destroyRef)).subscribe();
    this.ideaService.loadPending().pipe(takeUntilDestroyed(this.destroyRef)).subscribe();
    this.tareaService
      .sincronizarCicloActivo()
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe((cycle) => {
        if (!cycle || cycle.segundosRestantes <= 0) return;
        const mode = resolveRecoveredCycleMode(
          cycle.tipo,
          cycle.duracionMinutos,
          this.layoutService.longBreakMinutes()
        );
        const totalSeconds = Math.max(
          cycle.segundosRestantes,
          (cycle.duracionMinutos ?? this.getDefaultDurationSeconds(mode) / 60) * 60
        );
        this.activeMode.set(mode);
        this.maxTime.set(totalSeconds);
        this.timeLeft.set(cycle.segundosRestantes);
        this.startLocalTimer(cycle.segundosRestantes, 300);
      });
  }

  ngOnDestroy(): void {
    this.stopLocalTimer();
    this.document.title = this.initialDocumentTitle;
  }

  onModeSelection(ids: string[]): void {
    const mode = ids[0] as CycleMode | undefined;
    if (mode) {
      this.setMode(mode);
    }
  }

  setMode(mode: CycleMode): void {
    if (this.tareaService.isPomodoroActivo()) return;
    this.activeMode.set(mode);
    this.hasCustomDuration.set(false);
    const duration = this.getDefaultDurationSeconds(mode);
    this.maxTime.set(duration);
    this.timeLeft.set(duration);
  }

  onFocusTitleChange(value: string): void {
    this.tituloTarea.set(value);
    if (value.trim()) {
      this.focusValidationError.set(null);
    }
    this.tareaService.clearError();
  }

  onSelectTask(task: TareaEnfoque): void {
    if (this.tareaService.isPomodoroActivo()) return;
    this.previousTaskBeforeNew.set(null);
    this.tareaService.seleccionarTarea(task);
    this.tituloTarea.set(task.titulo);
    this.estimatedCycles.set(Math.max(1, task.pomodorosEstimados));
    this.focusValidationError.set(null);
  }

  onNewTask(): void {
    if (this.tareaService.isPomodoroActivo()) return;
    const current = this.tareaService.tareaActiva();
    if (current && !current.completada) {
      this.previousTaskBeforeNew.set(current);
    }
    this.tareaService.limpiarTareaActiva();
    this.tituloTarea.set('');
    this.estimatedCycles.set(2);
    this.focusValidationError.set(null);
  }

  onCancelNewTask(): void {
    const prev = this.previousTaskBeforeNew();
    this.previousTaskBeforeNew.set(null);
    if (prev) {
      this.tareaService.seleccionarTarea(prev);
      this.tituloTarea.set(prev.titulo);
      this.estimatedCycles.set(Math.max(1, prev.pomodorosEstimados));
      this.focusValidationError.set(null);
    }
  }

  toggleZenMode(): void {
    this.stageOverlay.runViewTransition(
      () => {
        this.zenMode.update((v) => !v);
      },
      undefined,
      { rootClass: 'vt-sanctuary-zen' }
    );
  }

  onWindowKeydown(event: KeyboardEvent): void {
    if (event.key === 'Escape' && this.zenMode()) {
      this.toggleZenMode();
      return;
    }

    if (event.code !== 'Space' || event.repeat || event.ctrlKey || event.altKey || event.metaKey) {
      return;
    }

    const target = event.target as HTMLElement | null;
    if (
      target &&
      (target.matches('input, textarea, select, button, a, [contenteditable="true"]') ||
        target.closest('dialog[open]'))
    ) {
      return;
    }

    event.preventDefault();
    this.handleStartStop();
  }

  onSaveTask(): void {
    if (this.tareaService.isPomodoroActivo()) return;

    const titulo = this.tituloTarea().trim();
    if (!titulo) {
      const msg = 'Define tu único foco de atención antes de guardar.';
      this.focusValidationError.set(msg);
      this.showNotice(msg);
      return;
    }

    this.focusValidationError.set(null);
    const activeTask = this.tareaService.tareaActiva();
    const desiredCycles = this.estimatedCycles();

    if (!activeTask || activeTask.completada) {
      this.tareaService.crearTarea('me', titulo, desiredCycles).subscribe({
        next: () => {
          this.previousTaskBeforeNew.set(null);
          this.showNotice('Intención registrada.');
        },
        error: () => this.showNotice(this.tareaService.error() || 'No se pudo guardar el foco.'),
      });
      return;
    }

    if (activeTask.titulo !== titulo || activeTask.pomodorosEstimados !== desiredCycles) {
      this.tareaService.editarTarea(activeTask.id, titulo, desiredCycles).subscribe({
        next: () => this.showNotice('Intención actualizada.'),
        error: () => this.showNotice(this.tareaService.error() || 'No se pudo actualizar la tarea.'),
      });
    }
  }

  handleStartStop(): void {
    if (this.tareaService.isPomodoroActivo()) {
      this.interruptActiveCycle();
      return;
    }

    const titulo = this.tituloTarea().trim();
    if (!titulo) {
      const msg = 'Define tu único foco de atención antes de iniciar.';
      this.focusValidationError.set(msg);
      this.showNotice(msg);
      return;
    }

    this.focusValidationError.set(null);
    const activeTask = this.tareaService.tareaActiva();
    const desiredCycles = this.estimatedCycles();

    if (!activeTask || activeTask.completada) {
      this.tareaService.crearTarea('me', titulo, desiredCycles).subscribe({
        next: (created) => {
          this.previousTaskBeforeNew.set(null);
          this.startCycleForTask(created.id);
        },
        error: () => this.showNotice(this.tareaService.error() || 'No se pudo guardar el foco.'),
      });
      return;
    }

    if (activeTask.titulo !== titulo || activeTask.pomodorosEstimados !== desiredCycles) {
      this.tareaService.editarTarea(activeTask.id, titulo, desiredCycles).subscribe({
        next: (updated) => this.startCycleForTask(updated.id),
        error: () => this.showNotice(this.tareaService.error() || 'No se pudo actualizar la tarea.'),
      });
      return;
    }

    this.startCycleForTask(activeTask.id);
  }

  resetTimer(): void {
    if (this.tareaService.isPomodoroActivo()) return;

    this.hasCustomDuration.set(false);
    const defaultDuration = this.getDefaultDurationSeconds(this.activeMode());
    this.maxTime.set(defaultDuration);
    this.timeLeft.set(defaultDuration);
  }

  addFiveMinutes(): void {
    if (this.tareaService.isPomodoroActivo()) return;
    this.hasCustomDuration.set(true);
    this.maxTime.update((seconds) => seconds + 5 * 60);
    this.timeLeft.update((seconds) => seconds + 5 * 60);
  }

  onCompleteTask(tareaId: string): void {
    if (this.tareaService.isPomodoroActivo()) return;
    this.tareaService.completarTarea(tareaId).subscribe({
      next: () => {
        if (!this.tareaService.tareaActiva()) {
          this.tituloTarea.set('');
          this.estimatedCycles.set(2);
        }
        this.showNotice('Intención completada.');
      },
      error: () => this.showNotice(this.tareaService.error() || 'No se pudo completar la tarea.'),
    });
  }

  onDeleteTask(tareaId: string): void {
    this.tareaService.eliminarTarea(tareaId).subscribe({
      next: () => {
        if (!this.tareaService.tareaActiva()) {
          this.tituloTarea.set('');
        }
        this.showNotice('Tarea eliminada.');
      },
      error: () => this.showNotice(this.tareaService.error() || 'No se pudo eliminar la tarea.'),
    });
  }

  onAddIdea(contenido: string): void {
    this.ideaService.captureIdea(contenido).subscribe({
      error: () => this.showNotice(this.ideaService.error() || 'No se pudo guardar el pensamiento.'),
    });
  }

  onConvertIdea(selection: Idea | IdeaConversionSelection): void {
    const idea = 'idea' in selection ? selection.idea : selection;
    const tipo: TipoConversionIdea = 'tipo' in selection ? selection.tipo : 'ENFOQUE';

    const request$ =
      tipo === 'ENFOQUE'
        ? this.ideaService.convertToFocusTask(idea.id, 2)
        : tipo === 'RUTINA'
          ? this.ideaService.convertIdea(idea.id, { tipo: 'RUTINA', seriesTotales: 1 })
          : this.ideaService.convertIdea(idea.id, { tipo: 'RECORDATORIO' });

    const successNotice =
      tipo === 'RECORDATORIO'
        ? 'Pensamiento convertido en recordatorio.'
        : tipo === 'RUTINA'
          ? 'Pensamiento convertido en hábito diario.'
          : 'Pensamiento convertido en tarea de enfoque.';

    request$.subscribe({
      next: () => {
        if (tipo === 'ENFOQUE') {
          this.tareaService.cargarTareas().pipe(takeUntilDestroyed(this.destroyRef)).subscribe();
        } else {
          this.agendaService.loadAll().pipe(takeUntilDestroyed(this.destroyRef)).subscribe();
        }
        this.showNotice(successNotice);
      },
      error: () =>
        this.showNotice(
          this.ideaService.error() || 'No se pudo convertir el pensamiento.'
        ),
    });
  }

  onDismissIdea(idea: Idea): void {
    this.ideaService.dismissIdea(idea.id).subscribe({
      next: () => this.showNotice('Pensamiento archivado.'),
      error: () => this.showNotice(this.ideaService.error() || 'No se pudo descartar el pensamiento.'),
    });
  }

  onDeleteIdea(idea: Idea): void {
    this.ideaService.deleteIdea(idea.id).subscribe({
      next: () => this.showNotice('Pensamiento eliminado.'),
      error: () => this.showNotice(this.ideaService.error() || 'No se pudo eliminar el pensamiento.'),
    });
  }

  private interruptActiveCycle(): void {
    this.stopLocalTimer();
    const active = this.tareaService.tareaActiva();
    if (!active) {
      this.tareaService.pausarCicloLocal();
      this.timeLeft.set(this.maxTime());
      return;
    }

    this.tareaService.interrumpirCiclo(active.id).subscribe({
      next: () => {
        this.hasCustomDuration.set(false);
        const duration = this.getDefaultDurationSeconds(this.activeMode());
        this.maxTime.set(duration);
        this.timeLeft.set(duration);
        this.showNotice('Ciclo interrumpido.');
      },
      error: () => {
        if (this.tareaService.isPomodoroActivo() && this.timeLeft() > 0) {
          this.startLocalTimer();
        }
        this.showNotice(this.tareaService.error() || 'No se pudo interrumpir el ciclo.');
      },
    });
  }

  private startCycleForTask(tareaId: string): void {
    const tipo = this.activeMode() === 'FOCUS' ? 'ENFOQUE' : 'RECESO';
    const duracionMinutos = Math.max(1, Math.round(this.maxTime() / 60));

    this.tareaService.iniciarCiclo(tareaId, duracionMinutos, tipo).subscribe({
      next: () => {
        this.timeLeft.set(duracionMinutos * 60);
        this.maxTime.set(duracionMinutos * 60);
        this.playCue(this.activeMode() === 'FOCUS' ? 'focus_start' : 'break_start');
        this.startLocalTimer();
      },
      error: () => {
        this.showNotice(this.tareaService.error() || 'Error al iniciar el ciclo. Intenta nuevamente.');
      },
    });
  }

  private startLocalTimer(secondsRemaining = this.timeLeft(), serverCushionMs = 0): void {
    if (secondsRemaining <= 0) return;
    this.stopLocalTimer();
    this.cycleEndsAtMs = Date.now() + secondsRemaining * 1000 + serverCushionMs;

    this.timerInterval = setInterval(() => {
      this.syncRemainingFromClock();
    }, 500);
  }

  private syncRemainingFromClock(): void {
    if (this.cycleEndsAtMs === null) return;

    const remainingMs = this.cycleEndsAtMs - Date.now();
    if (remainingMs > 0) {
      const nextSeconds = Math.ceil(remainingMs / 1000);
      if (nextSeconds !== this.timeLeft()) {
        this.timeLeft.set(nextSeconds);
      }
      return;
    }

    this.timeLeft.set(0);
    this.stopLocalTimer();
    this.handleCycleCompleted();
  }

  private handleCycleCompleted(): void {
    const completedMode = this.activeMode();
    this.playCue(completedMode === 'FOCUS' ? 'focus_complete' : 'break_complete');

    const active = this.tareaService.tareaActiva();
    if (!active) {
      this.tareaService.pausarCicloLocal();
      return;
    }

    const completedTipo = completedMode === 'FOCUS' ? 'ENFOQUE' : 'RECESO';

    this.tareaService.completarCiclo(active.id, completedTipo).subscribe({
      next: () => {
        const updatedCompleted = this.tareaService.tareaActiva()?.pomodorosCompletados ?? 0;
        const goalReached =
          completedMode === 'FOCUS' && updatedCompleted >= Math.max(1, active.pomodorosEstimados);

        const transition = resolveNextCycleTransition(
          completedMode,
          this.sessionFocusCount(),
          goalReached,
          this.layoutService.longBreakInterval()
        );

        this.sessionFocusCount.set(transition.nextSessionFocusCount);
        this.activeMode.set(transition.nextMode);
        this.hasCustomDuration.set(false);

        const nextDuration = this.getDefaultDurationSeconds(transition.nextMode);
        this.maxTime.set(nextDuration);
        this.timeLeft.set(nextDuration);
        this.showNotice(transition.notice);

        if (this.layoutService.desktopNotifications()) {
          const notificationTitle =
            completedMode === 'FOCUS' ? 'Enfoque completado' : 'Pausa finalizada';
          showSessionDesktopNotification(
            this.document.defaultView,
            notificationTitle,
            transition.notice
          );
        }

        this.tareaService.cargarTareas().pipe(takeUntilDestroyed(this.destroyRef)).subscribe();
      },
      error: () => {
        this.showNotice(
          this.tareaService.error() || 'El ciclo terminó localmente, pero falló la sincronización.'
        );
      },
    });
  }

  private playCue(cue: SessionSoundCue): void {
    if (!this.layoutService.chimeEnabled()) return;
    playSessionSound(this.document.defaultView, cue, {
      profile: this.layoutService.soundProfile(),
      volume: this.layoutService.soundVolume(),
    });
  }

  private stopLocalTimer(): void {
    if (this.timerInterval !== null) {
      clearInterval(this.timerInterval);
      this.timerInterval = null;
    }
    this.cycleEndsAtMs = null;
  }

  private getDefaultDurationSeconds(mode: CycleMode): number {
    if (mode === 'SHORT_BREAK') return this.layoutService.shortBreakMinutes() * 60;
    if (mode === 'LONG_BREAK') return this.layoutService.longBreakMinutes() * 60;
    return this.layoutService.focusMinutes() * 60;
  }

  private showNotice(message: string): void {
    this.snackbarMessage.set(message);
    this.snackbarOpen.set(true);
  }
}
