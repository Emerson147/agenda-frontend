import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { Router, RouterLink } from '@angular/router';
import { PracticanteProfileService } from '../../../../core/services/practicante-profile.service';
import { TareaEnfoqueService } from '../../../../core/services/tarea-enfoque.service';
import {
  M3ButtonAnchorComponent,
  M3ButtonGroupComponent,
  M3ButtonGroupOption,
  M3SnackbarComponent,
} from '../../../../shared/ui';
import { DashboardFocusPlannerComponent } from '../../components/dashboard-focus-planner.component';
import { DashboardHarmonyCardComponent } from '../../components/dashboard-harmony-card.component';
import { DashboardSecondaryBentoComponent } from '../../components/dashboard-secondary-bento.component';
import {
  CicloPeriodo,
  CircadianGreeting,
  DashboardTask,
  SolarRitual,
  TaskFilter,
} from '../../models/dashboard.model';
import { DashboardStateService } from '../../services/dashboard-state.service';

@Component({
  selector: 'app-dashboard-page',
  standalone: true,
  imports: [
    RouterLink,
    M3ButtonAnchorComponent,
    M3ButtonGroupComponent,
    M3SnackbarComponent,
    DashboardFocusPlannerComponent,
    DashboardHarmonyCardComponent,
    DashboardSecondaryBentoComponent,
  ],
  templateUrl: './dashboard-page.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    class: 'block w-full',
  },
})
export class DashboardPageComponent {
  readonly state = inject(DashboardStateService);
  readonly profileService = inject(PracticanteProfileService);
  private readonly tareaService = inject(TareaEnfoqueService);
  private readonly router = inject(Router);

  readonly snackbarOpen = signal(false);
  readonly snackbarMessage = signal('');
  readonly currentDate = signal<Date>(new Date());

  readonly cicloOptions: M3ButtonGroupOption[] = [
    { id: 'semana', label: 'Semana', icon: 'calendar_view_week' },
    { id: 'lunar', label: 'Lunar', icon: 'bedtime' },
    { id: 'estacion', label: 'Estación', icon: 'nature' },
    { id: 'anual', label: 'Anual', icon: 'calendar_today' },
  ];

  readonly circadianGreeting = computed<CircadianGreeting>(() => {
    const hour = this.currentDate().getHours();
    if (hour >= 5 && hour < 12) {
      return {
        greeting: 'Buenos días',
        phrase: 'Mente despejada para avanzar en tu intención principal con calma.',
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
        phrase: 'Cierra ciclos pendientes; la pausa de hoy prepara el enfoque de mañana.',
        icon: 'wb_twilight',
        phase: 'Fase de ocaso',
      };
    }
    return {
      greeting: 'Noche contemplativa',
      phrase: 'El santuario reposa. Cierra tus tareas y prioriza el descanso.',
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
    this.state.isPomodoroRunning()
      ? 'Volver al enfoque'
      : this.state.activeSanctuaryTask()
        ? 'Abrir Santuario'
        : 'Iniciar enfoque'
  );

  onCicloChange(ids: string[]): void {
    const next = ids[0] as CicloPeriodo | undefined;
    if (next) {
      this.state.setCiclo(next);
    }
  }

  onFilterChange(filter: TaskFilter): void {
    this.state.setFilter(filter);
  }

  onAddTask(payload: { title: string; pomodoros: number }): void {
    this.state.addTask(payload.title, payload.pomodoros);
  }

  onToggleTask(taskId: string): void {
    this.state.toggleTask(taskId);
  }

  onRemoveTask(taskId: string): void {
    this.state.removeTask(taskId);
  }

  onToggleRitual(ritualId: SolarRitual['id']): void {
    this.state.toggleRitualToday(ritualId);
  }

  onLaunchTask(task: DashboardTask): void {
    this.tareaService.crearTarea('practicante-1', task.title, task.pomodoros).subscribe({
      next: () => {
        void this.router.navigate(['/sanctuary']);
      },
      error: () => {
        this.snackbarMessage.set('No se pudo preparar la sesión de enfoque. Intenta nuevamente.');
        this.snackbarOpen.set(true);
      },
    });
  }

  onResumeSanctuary(): void {
    void this.router.navigate(['/sanctuary']);
  }
}
