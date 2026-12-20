import { ChangeDetectionStrategy, Component, computed, input, output, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { TareaEnfoque } from '../../../../core/models/tarea-enfoque.model';
import {
  M3ButtonComponent,
  M3CardComponent,
  M3DividerComponent,
  M3TextFieldComponent,
} from '../../../../shared/ui';

@Component({
  selector: 'app-focus-task-card',
  standalone: true,
  imports: [
    FormsModule,
    M3CardComponent,
    M3DividerComponent,
    M3ButtonComponent,
    M3TextFieldComponent,
  ],
  templateUrl: './focus-task-card.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class FocusTaskCardComponent {
  readonly title = input.required<string>();
  readonly estimatedCycles = input.required<number>();
  readonly completedCycles = input.required<number>();
  readonly focusMinutes = input.required<number>();
  readonly activeTask = input<TareaEnfoque | null>(null);
  readonly pendingTasks = input<readonly TareaEnfoque[]>([]);
  readonly isRunning = input<boolean>(false);
  readonly canCancelNew = input<boolean>(false);
  readonly errorText = input<string | null>(null);

  readonly titleChange = output<string>();
  readonly estimatedCyclesChange = output<number>();
  readonly startRequested = output<void>();
  readonly saveTaskRequested = output<void>();
  readonly selectTask = output<TareaEnfoque>();
  readonly completeTask = output<string>();
  readonly deleteTask = output<string>();
  readonly newTaskRequested = output<void>();
  readonly cancelNewRequested = output<void>();

  readonly editing = signal<boolean>(false);

  readonly showEditor = computed(() => {
    if (this.isRunning()) return false;
    const task = this.activeTask();
    return !task || Boolean(task.completada) || this.editing();
  });

  readonly otherPendingTasks = computed(() => {
    const activeId = this.activeTask()?.id;
    return this.pendingTasks().filter((item) => item.id !== activeId);
  });

  readonly estimatedDurationLabel = computed(() => {
    const mins = Math.max(1, this.estimatedCycles() * this.focusMinutes());
    const h = Math.floor(mins / 60);
    const rem = mins % 60;
    if (h === 0) return `${mins}m`;
    return rem === 0 ? `${h}h` : `${h}h ${rem}m`;
  });

  startEdit(): void {
    if (this.isRunning()) return;
    this.editing.set(true);
  }

  cancelEdit(): void {
    if (this.editing()) {
      const task = this.activeTask();
      if (task) {
        this.titleChange.emit(task.titulo);
        this.estimatedCyclesChange.emit(Math.max(1, task.pomodorosEstimados));
      }
      this.editing.set(false);
      return;
    }
    if (this.canCancelNew()) {
      this.cancelNewRequested.emit();
    }
  }

  confirmSave(): void {
    if (!this.title().trim()) return;
    this.saveTaskRequested.emit();
    this.editing.set(false);
  }

  requestNewTask(): void {
    this.editing.set(false);
    this.newTaskRequested.emit();
  }

  selectQueuedTask(task: TareaEnfoque): void {
    this.editing.set(false);
    this.selectTask.emit(task);
  }

  stepCycles(delta: number): void {
    const next = Math.min(8, Math.max(1, this.estimatedCycles() + delta));
    this.estimatedCyclesChange.emit(next);
  }
}
