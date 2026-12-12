import { ChangeDetectionStrategy, Component, computed, input, output, signal } from '@angular/core';
import { TareaEnfoque } from '../../../core/models/tarea-enfoque.model';
import {
  M3ButtonComponent,
  M3ButtonGroupComponent,
  M3ButtonGroupOption,
  M3CheckboxComponent,
  M3LinearProgressComponent,
} from '../../../shared/ui';
import { DashboardTask, TaskFilter } from '../models/dashboard.model';

@Component({
  selector: 'app-dashboard-focus-planner',
  standalone: true,
  imports: [
    M3ButtonComponent,
    M3ButtonGroupComponent,
    M3CheckboxComponent,
    M3LinearProgressComponent,
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <section
      aria-labelledby="dashboard-focus-heading"
      class="h-full rounded-m3-xl-inc bg-surface-low p-6 sm:p-8 flex flex-col justify-between gap-6">
      <div class="flex flex-col gap-5">
        <!-- Cabecera + Filtro segmentado -->
        <div class="flex flex-wrap items-start justify-between gap-4">
          <div class="flex flex-col gap-1">
            <h2 id="dashboard-focus-heading" class="text-headline-sm font-medium tracking-tight text-main">
              Foco de hoy
            </h2>
            <p class="text-[14px] text-muted tabular-nums">
              {{ completedCount() }} de {{ totalCount() }} intenciones · {{ completedMinutes() }}m de {{ plannedMinutes() }}m completados
            </p>
          </div>

          <m3-button-group
            variant="connected"
            size="sm"
            ariaLabel="Filtrar intenciones de hoy"
            [options]="filterOptions"
            [value]="[activeFilter()]"
            (selectionChange)="onFilterSelect($event)" />
        </div>

        <!-- Foco activo sincronizado con Santuario -->
        @if (activeSanctuaryTask(); as liveTask) {
          <div
            class="rounded-m3-xl p-4 sm:p-5 flex flex-wrap items-center justify-between gap-4 transition-colors m3-transition-fast"
            [class.bg-tertiary-box]="isPomodoroRunning()"
            [class.text-on-tertiary-box]="isPomodoroRunning()"
            [class.bg-primary-box]="!isPomodoroRunning()"
            [class.text-on-primary-box]="!isPomodoroRunning()">
            <div class="flex items-center gap-3.5 min-w-0 flex-1">
              <div
                class="w-11 h-11 rounded-m3-lg flex items-center justify-center shrink-0"
                [class.bg-tertiary]="isPomodoroRunning()"
                [class.text-on-tertiary]="isPomodoroRunning()"
                [class.bg-primary]="!isPomodoroRunning()"
                [class.text-on-primary]="!isPomodoroRunning()">
                <span class="material-symbols-rounded text-[22px] icon-filled" aria-hidden="true">
                  {{ isPomodoroRunning() ? 'timer' : 'spa' }}
                </span>
              </div>
              <div class="min-w-0">
                <p class="text-[13px] font-medium opacity-85">
                  {{ isPomodoroRunning() ? 'Sesión en curso en Santuario' : 'Intención lista en Santuario' }}
                </p>
                <p class="text-body-md font-semibold truncate">
                  {{ liveTask.titulo }}
                </p>
                <p class="text-[13px] opacity-80 tabular-nums">
                  {{ liveTask.pomodorosCompletados ?? 0 }}/{{ liveTask.pomodorosEstimados }} ciclos · {{ focusMinutesPerCycle() }}m por ciclo
                </p>
              </div>
            </div>

            <m3-button
              variant="tonal"
              size="md"
              [morph]="true"
              [icon]="isPomodoroRunning() ? 'arrow_forward' : 'play_arrow'"
              (action)="resumeSanctuary.emit()">
              {{ isPomodoroRunning() ? 'Volver al temporizador' : 'Retomar' }}
            </m3-button>
          </div>
        }

        <!-- Captura rápida de intención -->
        <form
          class="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5"
          (submit)="onSubmit($event)">
          <label for="dashboard-new-task" class="sr-only">Nueva intención de enfoque</label>
          <input
            id="dashboard-new-task"
            type="text"
            [value]="draftTitle()"
            (input)="onTitleInput($event)"
            placeholder="Agregar una intención para hoy..."
            maxlength="120"
            class="flex-1 min-w-0 h-12 px-4 rounded-full bg-surface-box text-body-md text-main placeholder:text-muted/80 focus-ring-m3 outline-none transition-[background-color,box-shadow] m3-transition-fast focus:bg-surface-high" />

          <div class="flex items-center justify-between sm:justify-end gap-2 shrink-0">
            <div
              class="inline-flex items-center h-12 px-1.5 rounded-full bg-surface-box gap-1"
              role="group"
              aria-label="Ciclos Pomodoro estimados">
              <button
                type="button"
                (click)="stepCycles(-1)"
                [disabled]="draftCycles() <= 1"
                aria-label="Reducir ciclos"
                class="state-layer focus-ring-m3 w-9 h-9 rounded-full flex items-center justify-center text-muted hover:text-main disabled:opacity-40 cursor-pointer">
                <span class="material-symbols-rounded text-[18px]" aria-hidden="true">remove</span>
              </button>
              <span class="text-[13px] font-medium text-main tabular-nums px-1 min-w-12 text-center">
                {{ draftCycles() }}×{{ focusMinutesPerCycle() }}m
              </span>
              <button
                type="button"
                (click)="stepCycles(1)"
                [disabled]="draftCycles() >= 6"
                aria-label="Aumentar ciclos"
                class="state-layer focus-ring-m3 w-9 h-9 rounded-full flex items-center justify-center text-muted hover:text-main disabled:opacity-40 cursor-pointer">
                <span class="material-symbols-rounded text-[18px]" aria-hidden="true">add</span>
              </button>
            </div>

            <m3-button
              type="submit"
              variant="tonal"
              size="md"
              [morph]="true"
              icon="add"
              [disabled]="!canSubmit()">
              Añadir
            </m3-button>
          </div>
        </form>

        <!-- Lista de intenciones -->
        @if (tasks().length > 0) {
          <ul class="flex flex-col divide-y divide-outline-sub/45" role="list">
            @for (task of tasks(); track task.id) {
              <li class="py-3 first:pt-1 last:pb-1 flex items-center gap-3">
                <m3-checkbox
                  [checked]="task.completed"
                  [ariaLabel]="'Marcar ' + task.title"
                  (changed)="toggleTask.emit(task.id)" />

                <div class="min-w-0 flex-1">
                  <p
                    class="text-body-md font-medium truncate transition-colors m3-transition-fast"
                    [class.line-through]="task.completed"
                    [class.text-muted]="task.completed"
                    [class.text-main]="!task.completed">
                    {{ task.title }}
                  </p>
                  <p class="text-[13px] text-muted tabular-nums">
                    {{ task.pomodorosCompleted }}/{{ task.pomodoros }} ciclos · {{ task.pomodoros * focusMinutesPerCycle() }}m
                  </p>
                </div>

                <div class="flex items-center gap-1 shrink-0">
                  @if (!task.completed) {
                    <m3-button
                      variant="tonal"
                      size="sm"
                      [morph]="true"
                      icon="play_arrow"
                      [ariaLabel]="'Enfocar ' + task.title + ' en Santuario'"
                      (action)="launchTask.emit(task)">
                      Enfocar
                    </m3-button>
                  }

                  <button
                    type="button"
                    (click)="removeTask.emit(task.id)"
                    [attr.aria-label]="'Eliminar ' + task.title"
                    title="Eliminar"
                    class="state-layer focus-ring-m3 touch-target-48 relative w-9 h-9 rounded-full flex items-center justify-center text-muted hover:text-error transition-colors cursor-pointer">
                    <span class="material-symbols-rounded text-[18px] z-10 pointer-events-none" aria-hidden="true">close</span>
                  </button>
                </div>
              </li>
            }
          </ul>
        } @else {
          <div class="py-8 text-center flex flex-col items-center gap-2">
            <span class="material-symbols-rounded text-3xl text-muted/70" aria-hidden="true">task_alt</span>
            <p class="text-[14px] text-muted">
              {{ emptyStateLabel() }}
            </p>
          </div>
        }
      </div>

      <!-- Barra de avance diario -->
      <div class="pt-4 border-t border-outline-sub/45 flex flex-col gap-2">
        <div class="flex items-center justify-between text-[13px]">
          <span class="font-medium text-muted">Progreso de ciclos de hoy</span>
          <span class="font-semibold text-main tabular-nums">{{ progressPercent() }}%</span>
        </div>
        <m3-linear-progress
          [value]="progressPercent()"
          color="primary"
          ariaLabel="Progreso de ciclos Pomodoro de hoy" />
      </div>
    </section>
  `,
})
export class DashboardFocusPlannerComponent {
  readonly tasks = input.required<readonly DashboardTask[]>();
  readonly totalCount = input.required<number>();
  readonly completedCount = input.required<number>();
  readonly plannedMinutes = input.required<number>();
  readonly completedMinutes = input.required<number>();
  readonly progressPercent = input.required<number>();
  readonly activeFilter = input.required<TaskFilter>();
  readonly focusMinutesPerCycle = input.required<number>();
  readonly activeSanctuaryTask = input<TareaEnfoque | null>(null);
  readonly isPomodoroRunning = input<boolean>(false);

  readonly filterChange = output<TaskFilter>();
  readonly addTask = output<{ title: string; pomodoros: number }>();
  readonly toggleTask = output<string>();
  readonly removeTask = output<string>();
  readonly launchTask = output<DashboardTask>();
  readonly resumeSanctuary = output<void>();

  readonly draftTitle = signal('');
  readonly draftCycles = signal(2);
  readonly canSubmit = computed(() => this.draftTitle().trim().length > 0);

  readonly filterOptions: M3ButtonGroupOption[] = [
    { id: 'all', label: 'Todas' },
    { id: 'pending', label: 'Pendientes' },
    { id: 'completed', label: 'Hechas' },
  ];

  readonly emptyStateLabel = computed(() => {
    const filter = this.activeFilter();
    if (filter === 'completed') return 'Aún no hay intenciones completadas hoy.';
    if (filter === 'pending') return 'Todas tus intenciones de hoy están completas.';
    return 'Añade tu primera intención para comenzar el día con claridad.';
  });

  onFilterSelect(ids: string[]): void {
    const next = ids[0] as TaskFilter | undefined;
    if (next) {
      this.filterChange.emit(next);
    }
  }

  onTitleInput(event: Event): void {
    const inputEl = event.target as HTMLInputElement;
    this.draftTitle.set(inputEl.value);
  }

  stepCycles(delta: number): void {
    this.draftCycles.update((value) => Math.min(6, Math.max(1, value + delta)));
  }

  onSubmit(event: Event): void {
    event.preventDefault();
    const title = this.draftTitle().trim();
    if (!title) return;
    this.addTask.emit({ title, pomodoros: this.draftCycles() });
    this.draftTitle.set('');
  }
}
