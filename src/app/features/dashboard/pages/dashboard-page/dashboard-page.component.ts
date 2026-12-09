import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Router, RouterModule } from '@angular/router';
import { TareaEnfoqueService } from '../../../../core/services/tarea-enfoque.service';
import { DashboardSecondaryBentoComponent } from '../../components/dashboard-secondary-bento/dashboard-secondary-bento.component';
import {
  M3ButtonGroupComponent,
  M3ButtonGroupOption,
  M3LinearProgressComponent,
  M3SnackbarComponent
} from '../../../../shared/ui';

export interface SubTask {
  id: string;
  title: string;
  completed: boolean;
}

export interface DashboardTask {
  id: string;
  title: string;
  pomodoros: number;
  pomodorosCompleted: number;
  durationLabel: string;
  tag: string;
  tagColorClass: string;
  timeSlot?: string;
  completed: boolean;
  subtasks?: SubTask[];
}

export interface TimeBlock {
  id: string;
  title: string;
  startTime: string; // e.g. "09:00"
  endTime: string;   // e.g. "10:30"
  durationMinutes: number;
  category: 'deep-work' | 'meeting' | 'routine' | 'break';
  categoryLabel: string;
}

export type FilterCategory = 'all' | 'deep-work' | 'quick' | 'completed';

export type CicloPeriodo = 'semana' | 'lunar' | 'estacion' | 'anual';

@Component({
  selector: 'app-dashboard-page',
  standalone: true,
  imports: [
    CommonModule,
    FormsModule,
    RouterModule,
    DashboardSecondaryBentoComponent,
    M3LinearProgressComponent,
    M3ButtonGroupComponent,
    M3SnackbarComponent
],
  templateUrl: './dashboard-page.component.html',
  styleUrl: './dashboard-page.component.css',
  changeDetection: ChangeDetectionStrategy.OnPush
})
export class DashboardPageComponent {

  private readonly tareaService = inject(TareaEnfoqueService);
  private readonly router = inject(Router);

  readonly snackbarOpen = signal(false);
  readonly snackbarMessage = signal('');

  // Active filter tab (Material 3 Segmented Button)
  activeFilter = signal<FilterCategory>('all');

  // Mobile view toggle (Intentions vs Daily Schedule)
  mobileTab = signal<'intentions' | 'schedule'>('intentions');

  // Intentions state
  newTaskTitle = signal<string>('');
  newTaskPomodoros = signal<number>(2);
  newTaskTag = signal<string>('deep-work');

  selectedCiclo = signal<CicloPeriodo>('semana');

  readonly cicloOptions: M3ButtonGroupOption[] = [
    { id: 'semana', label: 'Semana', icon: 'calendar_view_week' },
    { id: 'lunar', label: 'Lunar', icon: 'bedtime' },
    { id: 'estacion', label: 'Estación', icon: 'nature' },
    { id: 'anual', label: 'Anual', icon: 'calendar_today' }
  ];

  onCicloChange(ids: string[]): void {
    const next = ids[0] as CicloPeriodo | undefined;
    if (next) {
      this.selectedCiclo.set(next);
    }
  }

  // Temporal & Circadian Intelligence
  currentDate = signal<Date>(new Date());

  circadianGreeting = computed<{ greeting: string; phrase: string; icon: string; phase: string }>(() => {
    const hour = this.currentDate().getHours();
    if (hour >= 5 && hour < 12) {
      return {
        greeting: 'Buenos días',
        phrase: 'Mente clara y presente. Momento propicio para sumergirte en tu trabajo de mayor profundidad.',
        icon: 'wb_sunny',
        phase: 'Fase Matutina • Enfoque Profundo'
      };
    } else if (hour >= 12 && hour < 18) {
      return {
        greeting: 'Buenas tardes',
        phrase: 'Mantén la cadencia y el ritmo pausado. Protege tu atención de la sobreestimulación.',
        icon: 'light_mode',
        phase: 'Fase Diurna • Flujo Continuo'
      };
    } else if (hour >= 18 && hour < 22) {
      return {
        greeting: 'Ocaso sereno',
        phrase: 'Cierra ciclos pendientes. La pausa y el recogimiento nutren el trabajo de mañana.',
        icon: 'wb_twilight',
        phase: 'Fase de Ocaso • Transición Consciente'
      };
    } else {
      return {
        greeting: 'Noche contemplativa',
        phrase: 'El santuario reposa. Despeja la mente y abraza la serenidad del descanso.',
        icon: 'bedtime',
        phase: 'Fase Nocturna • Reposo y Regeneración'
      };
    }
  });

  formattedDate = computed<string>(() => {
    const d = this.currentDate();
    const options: Intl.DateTimeFormatOptions = { weekday: 'long', day: 'numeric', month: 'long' };
    const raw = d.toLocaleDateString('es-ES', options);
    return raw.charAt(0).toUpperCase() + raw.slice(1);
  });

  // Primary active task for Quick Launch Bento Card
  primaryActiveTask = computed<DashboardTask | undefined>(() => this.tasks().find(t => !t.completed) || this.tasks()[0]);

  // Pre-populated realistic tasks aligned with Material 3 & Zen sanctuary
  tasks = signal<DashboardTask[]>([
    {
      id: 'task-1',
      title: 'Architect Focus Sanctuary layout & transitions',
      pomodoros: 3,
      pomodorosCompleted: 2,
      durationLabel: '75m',
      timeSlot: '09:00 - 10:15',
      tag: '#architecture',
      tagColorClass: 'bg-tertiary-box text-on-tertiary-box border-tertiary/25',
      completed: false,
      subtasks: [
        { id: 'st-1', title: 'Material 3 Expressive Bento canvas', completed: true },
        { id: 'st-2', title: 'Canonical M3 Navigation Rail implementation', completed: true },
        { id: 'st-3', title: 'Visual hourly timebox timeline synchronization', completed: false }
      ]
    },
    {
      id: 'task-2',
      title: 'Review pull request & token pipeline',
      pomodoros: 1,
      pomodorosCompleted: 1,
      durationLabel: '25m',
      timeSlot: '11:00 - 11:30',
      tag: '#code-review',
      tagColorClass: 'bg-surface-box text-main border-outline-sub',
      completed: true
    },
    {
      id: 'task-3',
      title: 'Audit Pomodoro state machine & audio chimes',
      pomodoros: 2,
      pomodorosCompleted: 0,
      durationLabel: '50m',
      timeSlot: '14:30 - 15:30',
      tag: '#deep-work',
      tagColorClass: 'bg-tertiary-box text-on-tertiary-box border-tertiary/25',
      completed: false,
      subtasks: [
        { id: 'st-4', title: 'Test pause and resume cycles', completed: false },
        { id: 'st-5', title: 'Verify audio chime notification on completion', completed: false }
      ]
    },
    {
      id: 'task-4',
      title: 'Weekly mindfulness sync with team',
      pomodoros: 1,
      pomodorosCompleted: 0,
      durationLabel: '30m',
      timeSlot: '16:00 - 16:30',
      tag: '#meeting',
      tagColorClass: 'bg-sec-box text-on-sec-box border-outline-sub',
      completed: false
    }
  ]);

  // Filtered tasks via M3 Segmented Buttons
  filteredTasks = computed(() => {
    const f = this.activeFilter();
    const all = this.tasks();
    if (f === 'completed') return all.filter(t => t.completed);
    if (f === 'deep-work') return all.filter(t => t.tag === '#architecture' || t.tag === '#deep-work');
    if (f === 'quick') return all.filter(t => t.pomodoros <= 1);
    return all;
  });

  // Scheduled time blocks for the daily visual calendar grid
  timeBlocks = signal<TimeBlock[]>([
    {
      id: 'b-1',
      title: 'Morning Mindfulness & Daily Intentions',
      startTime: '08:00',
      endTime: '08:30',
      durationMinutes: 30,
      category: 'routine',
      categoryLabel: 'Routine'
    },
    {
      id: 'b-2',
      title: 'Architect Focus Sanctuary layout & transitions',
      startTime: '09:00',
      endTime: '10:15',
      durationMinutes: 75,
      category: 'deep-work',
      categoryLabel: 'Deep Work'
    },
    {
      id: 'b-3',
      title: 'Review pull request & token pipeline',
      startTime: '11:00',
      endTime: '11:30',
      durationMinutes: 30,
      category: 'deep-work',
      categoryLabel: 'Deep Work'
    },
    {
      id: 'b-4',
      title: 'Mindful Lunch & Digital Detox Walk',
      startTime: '12:30',
      endTime: '13:30',
      durationMinutes: 60,
      category: 'break',
      categoryLabel: 'Break'
    },
    {
      id: 'b-5',
      title: 'Audit Pomodoro state machine & audio chimes',
      startTime: '14:30',
      endTime: '15:30',
      durationMinutes: 60,
      category: 'deep-work',
      categoryLabel: 'Deep Work'
    },
    {
      id: 'b-6',
      title: 'Weekly mindfulness sync with team',
      startTime: '16:00',
      endTime: '16:30',
      durationMinutes: 30,
      category: 'meeting',
      categoryLabel: 'Meeting'
    }
  ]);

  // Hourly slots from 07:00 to 19:00
  readonly hours = [
    '07:00', '08:00', '09:00', '10:00', '11:00',
    '12:00', '13:00', '14:00', '15:00', '16:00',
    '17:00', '18:00', '19:00'
  ];

  // Calculated Metrics
  totalPlannedMinutes = computed(() => {
    return this.tasks().reduce((acc, t) => acc + (t.pomodoros * 25), 0);
  });

  completedMinutes = computed(() => {
    return this.tasks().reduce((acc, t) => acc + (t.pomodorosCompleted * 25), 0);
  });

  totalCompletedTasks = computed(() => {
    return this.tasks().filter(t => t.completed).length;
  });

  progressPercentage = computed(() => {
    const total = this.totalPlannedMinutes();
    if (total === 0) return 0;
    return Math.min(100, Math.round((this.completedMinutes() / total) * 100));
  });

  setFilter(filter: FilterCategory): void {
    this.activeFilter.set(filter);
  }

  onTitleInput(event: Event): void {
    const input = event.target as HTMLInputElement;
    this.newTaskTitle.set(input?.value ?? '');
  }

  onPomodorosChange(event: Event): void {
    const select = event.target as HTMLSelectElement;
    this.newTaskPomodoros.set(Number(select?.value || 2));
  }

  addTask(): void {
    const title = this.newTaskTitle().trim();
    if (!title) return;

    const newTask: DashboardTask = {
      id: 'task-' + Date.now(),
      title,
      pomodoros: this.newTaskPomodoros(),
      pomodorosCompleted: 0,
      durationLabel: `${this.newTaskPomodoros() * 25}m`,
      tag: `#${this.newTaskTag()}`,
      tagColorClass: this.newTaskTag() === 'deep-work'
        ? 'bg-tertiary-box text-on-tertiary-box border-tertiary/25'
        : 'bg-surface-box text-main border-outline-sub',
      completed: false
    };

    this.tasks.update(all => [newTask, ...all]);
    this.newTaskTitle.set('');
  }

  toggleTask(taskId: string): void {
    this.tasks.update(all =>
      all.map(task => {
        if (task.id === taskId) {
          const next = !task.completed;
          return {
            ...task,
            completed: next,
            pomodorosCompleted: next ? task.pomodoros : 0
          };
        }
        return task;
      })
    );
  }

  toggleSubtask(taskId: string, subtaskId: string): void {
    this.tasks.update(all =>
      all.map(task => {
        if (task.id === taskId && task.subtasks) {
          const updated = task.subtasks.map(st =>
            st.id === subtaskId ? { ...st, completed: !st.completed } : st
          );
          return { ...task, subtasks: updated };
        }
        return task;
      })
    );
  }

  startFocusSession(task: DashboardTask): void {
    this.tareaService.crearTarea('practicante-1', task.title, task.pomodoros).subscribe({
      next: () => {
        this.router.navigate(['/sanctuary']);
      },
      error: () => {
        this.snackbarMessage.set('No se pudo preparar la sesión de enfoque. Intentá nuevamente.');
        this.snackbarOpen.set(true);
      }
    });
  }

  enterSanctuary(): void {
    this.router.navigate(['/sanctuary']);
  }

  getBlockStyle(block: TimeBlock): { [key: string]: string } {
    // 07:00 is minute 0. 1 hour = 64px.
    const [startH, startM] = block.startTime.split(':').map(Number);
    const startMinutesFrom7 = (startH - 7) * 60 + startM;
    const topPx = Math.max(0, (startMinutesFrom7 / 60) * 64);
    const heightPx = Math.max(36, (block.durationMinutes / 60) * 64 - 4);

    return {
      top: `${topPx}px`,
      height: `${heightPx}px`
    };
  }

  getCategoryContainerClasses(category: TimeBlock['category']): string {
    switch (category) {
      case 'deep-work':
        return 'bg-primary-box text-on-primary-box hover:brightness-95 shadow-m3-level1';
      case 'meeting':
        return 'bg-tertiary-box text-on-tertiary-box hover:brightness-95 shadow-m3-level1';
      case 'break':
        return 'bg-sec-box text-on-sec-box hover:brightness-95 shadow-m3-level1';
      case 'routine':
      default:
        return 'bg-surface-highest text-main hover:brightness-95 shadow-m3-level1';
    }
  }

  getCategoryIcon(category: TimeBlock['category']): string {
    switch (category) {
      case 'deep-work':
        return 'spa';
      case 'meeting':
        return 'groups';
      case 'break':
        return 'coffee';
      case 'routine':
      default:
        return 'wb_sunny';
    }
  }
}
