import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  computed,
  inject,
  signal,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { Router, RouterLink } from '@angular/router';
import { TareaEnfoque } from '../../../../core/models/tarea-enfoque.model';
import { AgendaService } from '../../../../core/services/agenda.service';
import { PracticanteProfileService } from '../../../../core/services/practicante-profile.service';
import { TareaEnfoqueService } from '../../../../core/services/tarea-enfoque.service';
import {
  M3ButtonAnchorComponent,
  M3ButtonGroupComponent,
  M3ButtonGroupOption,
  M3SnackbarComponent,
} from '../../../../shared/ui';
import { DashboardFocusSummaryComponent } from '../../components/dashboard-focus-summary/dashboard-focus-summary.component';
import { DashboardHabitTrackerComponent } from '../../components/dashboard-habit-tracker/dashboard-habit-tracker.component';
import { DashboardHarmonyCardComponent } from '../../components/dashboard-harmony-card/dashboard-harmony-card.component';
import { DashboardJournalCardComponent } from '../../components/dashboard-journal-card/dashboard-journal-card.component';
import { CircadianGreeting, HistoryRangeDays } from '../../models/dashboard.model';
import { DashboardStateService } from '../../services/dashboard-state.service';

@Component({
  selector: 'app-dashboard-page',
  standalone: true,
  imports: [
    RouterLink,
    M3ButtonAnchorComponent,
    M3ButtonGroupComponent,
    M3SnackbarComponent,
    DashboardHabitTrackerComponent,
    DashboardHarmonyCardComponent,
    DashboardJournalCardComponent,
    DashboardFocusSummaryComponent,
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
        phrase: 'Mente despejada para avanzar en tus hábitos y tu enfoque principal con calma.',
        icon: 'wb_sunny',
        phase: 'Fase matutina',
      };
    }
    if (hour >= 12 && hour < 18) {
      return {
        greeting: 'Buenas tardes',
        phrase: 'Mantén una cadencia pausada y protege tu atención entre bloques.',
        icon: 'light_mode',
        phase: 'Fase diurna',
      };
    }
    if (hour >= 18 && hour < 22) {
      return {
        greeting: 'Ocaso sereno',
        phrase: 'Revisa cómo avanzaste hoy y prepara tu cierre nocturno sin prisa.',
        icon: 'wb_twilight',
        phase: 'Fase de ocaso',
      };
    }
    return {
      greeting: 'Noche contemplativa',
      phrase: 'Tu espejo real de constancia. Cierra el día y descansa con tranquilidad.',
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

  readonly primaryActionLabel = computed(() =>
    this.state.isPomodoroRunning() ? 'Volver al enfoque' : 'Abrir Santuario'
  );

  constructor() {
    this.agendaService
      .loadAll(this.state.todayIso())
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe();
    this.tareaService.cargarTareas().pipe(takeUntilDestroyed(this.destroyRef)).subscribe();
    this.state
      .loadRange(this.state.selectedRange())
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe();
  }

  onRangeChange(ids: string[]): void {
    const parsed = Number(ids[0]) as HistoryRangeDays;
    if (parsed === 7 || parsed === 14 || parsed === 30) {
      this.state.loadRange(parsed).pipe(takeUntilDestroyed(this.destroyRef)).subscribe();
    }
  }

  onMarkHabitSeries(rutinaId: string): void {
    this.agendaService.markRutinaSeries(rutinaId, this.state.todayIso()).subscribe({
      next: () => this.showNotice('Hábito registrado para hoy.'),
      error: () =>
        this.showNotice(this.agendaService.error() || 'No se pudo registrar el hábito.'),
    });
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

  private showNotice(message: string): void {
    this.snackbarMessage.set(message);
    this.snackbarOpen.set(true);
  }
}
