import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  computed,
  inject,
  signal,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { Router } from '@angular/router';
import { Recordatorio } from '../../../../core/models/agenda.model';
import { TareaEnfoque } from '../../../../core/models/tarea-enfoque.model';
import { AgendaService } from '../../../../core/services/agenda.service';
import { IdeaInboxService } from '../../../../core/services/idea-inbox.service';
import { PracticanteProfileService } from '../../../../core/services/practicante-profile.service';
import { TareaEnfoqueService } from '../../../../core/services/tarea-enfoque.service';
import {
  M3ButtonGroupComponent,
  M3ButtonGroupOption,
  M3SnackbarComponent,
} from '../../../../shared/ui';
import { DashboardFocusSummaryComponent } from '../../components/dashboard-focus-summary/dashboard-focus-summary.component';
import { DashboardHabitTrackerComponent } from '../../components/dashboard-habit-tracker/dashboard-habit-tracker.component';
import { DashboardHabitsProgressComponent } from '../../components/dashboard-habits-progress/dashboard-habits-progress.component';
import { DashboardJournalCardComponent } from '../../components/dashboard-journal-card/dashboard-journal-card.component';
import { DashboardPhaseEnergyComponent } from '../../components/dashboard-phase-energy/dashboard-phase-energy.component';
import { DashboardProfileRailComponent } from '../../components/dashboard-profile-rail/dashboard-profile-rail.component';
import { DashboardTonalSummaryComponent } from '../../components/dashboard-tonal-summary/dashboard-tonal-summary.component';
import {
  CircadianGreeting,
  DashboardNowSnapshot,
  HabitProgressItem,
  HistoryRangeDays,
} from '../../models/dashboard.model';
import { DashboardStateService } from '../../services/dashboard-state.service';

@Component({
  selector: 'app-dashboard-page',
  standalone: true,
  imports: [
    M3ButtonGroupComponent,
    M3SnackbarComponent,
    DashboardTonalSummaryComponent,
    DashboardHabitsProgressComponent,
    DashboardPhaseEnergyComponent,
    DashboardHabitTrackerComponent,
    DashboardProfileRailComponent,
    DashboardFocusSummaryComponent,
    DashboardJournalCardComponent,
  ],
  templateUrl: './dashboard-page.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    class: 'flex flex-col w-full min-h-full',
  },
})
export class DashboardPageComponent {
  private readonly destroyRef = inject(DestroyRef);
  private readonly agendaService = inject(AgendaService);
  private readonly tareaService = inject(TareaEnfoqueService);
  private readonly ideaInboxService = inject(IdeaInboxService);
  private readonly router = inject(Router);
  readonly state = inject(DashboardStateService);
  readonly profileService = inject(PracticanteProfileService);

  readonly snackbarOpen = signal(false);
  readonly snackbarMessage = signal('');
  readonly currentDate = signal<Date>(new Date());

  readonly rangeOptions: M3ButtonGroupOption[] = [
    { id: '7', label: '7 días', icon: 'calendar_view_week' },
    { id: '14', label: '14 días', icon: 'date_range' },
    { id: '30', label: '30 días', icon: 'calendar_month' },
  ];

  readonly circadianGreeting = computed<CircadianGreeting>(() => {
    const hour = this.currentDate().getHours();
    if (hour >= 5 && hour < 12) {
      return {
        greeting: 'Buenos días',
        phrase: 'Vista serena de tu semana, tus hábitos y tu enfoque.',
        icon: 'wb_sunny',
        phase: 'Fase matutina',
      };
    }
    if (hour >= 12 && hour < 18) {
      return {
        greeting: 'Buenas tardes',
        phrase: 'Mantén una cadencia pausada entre bloques.',
        icon: 'light_mode',
        phase: 'Fase diurna',
      };
    }
    if (hour >= 18 && hour < 22) {
      return {
        greeting: 'Ocaso sereno',
        phrase: 'Revisa tu pulso del día antes del cierre nocturno.',
        icon: 'wb_twilight',
        phase: 'Fase de ocaso',
      };
    }
    return {
      greeting: 'Noche contemplativa',
      phrase: 'Tu espejo real de constancia.',
      icon: 'bedtime',
      phase: 'Fase nocturna',
    };
  });

  readonly formattedDate = computed<string>(() => {
    const raw = this.currentDate().toLocaleDateString('es-ES', {
      weekday: 'long',
      day: 'numeric',
      month: 'long',
    });
    return raw.charAt(0).toUpperCase() + raw.slice(1);
  });

  readonly personalizedGreeting = computed(() => {
    const base = this.circadianGreeting().greeting;
    const name = this.profileService.firstName();
    return name ? `${base}, ${name}` : base;
  });

  constructor() {
    this.agendaService
      .loadAll(this.state.todayIso())
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe();
    this.tareaService.cargarTareas().pipe(takeUntilDestroyed(this.destroyRef)).subscribe();
    this.ideaInboxService.loadPending().pipe(takeUntilDestroyed(this.destroyRef)).subscribe();
    this.state
      .loadRange(this.state.selectedRange())
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe();
    this.state.loadCurrentWeek().pipe(takeUntilDestroyed(this.destroyRef)).subscribe();
  }

  onRangeChange(ids: string[]): void {
    const parsed = Number(ids[0]) as HistoryRangeDays;
    if (parsed === 7 || parsed === 14 || parsed === 30) {
      this.state.loadRange(parsed).pipe(takeUntilDestroyed(this.destroyRef)).subscribe();
    }
  }

  onActivateNow(snapshot: DashboardNowSnapshot): void {
    if (snapshot.actionRoute === '/sanctuary' && snapshot.focusTaskId && !this.state.isPomodoroRunning()) {
      const targetTask = this.state.focusTasks().find((t) => t.id === snapshot.focusTaskId);
      if (targetTask) {
        this.tareaService.seleccionarTarea(targetTask);
      }
    }
    void this.router.navigate([snapshot.actionRoute]);
  }

  onOpenAgendaDate(fecha: string): void {
    this.agendaService.changeDate(fecha).pipe(takeUntilDestroyed(this.destroyRef)).subscribe();
    void this.router.navigate(['/agenda']);
  }

  onLaunchTask(task: TareaEnfoque): void {
    if (this.state.isPomodoroRunning()) {
      void this.router.navigate(['/sanctuary']);
      return;
    }
    this.tareaService.seleccionarTarea(task);
    void this.router.navigate(['/sanctuary']);
  }

  onMarkHabit(habit: HabitProgressItem): void {
    if (habit.isCompleted) return;
    const willComplete = habit.completedSeries + 1 >= habit.totalSeries;
    this.agendaService
      .markRutinaSeries(habit.id, this.state.todayIso())
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: () => {
          if (willComplete) {
            this.snackbarMessage.set(`Hábito completado: ${habit.titulo}`);
            this.snackbarOpen.set(true);
          }
        },
        error: () => {
          this.snackbarMessage.set('No se pudo registrar el avance del hábito.');
          this.snackbarOpen.set(true);
        },
      });
  }

  onCompleteReminder(reminder: Recordatorio): void {
    if (reminder.completado) return;
    this.agendaService
      .completeRecordatorio(reminder.id)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: () => {
          this.snackbarMessage.set(`Aviso completado: ${reminder.titulo}`);
          this.snackbarOpen.set(true);
        },
        error: () => {
          this.snackbarMessage.set('No se pudo completar el recordatorio.');
          this.snackbarOpen.set(true);
        },
      });
  }
}
