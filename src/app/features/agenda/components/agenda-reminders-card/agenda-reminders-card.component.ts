import { ChangeDetectionStrategy, Component, computed, input, output, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Recordatorio } from '../../../../core/models/agenda.model';
import {
  M3ButtonComponent,
  M3CardComponent,
  M3CheckboxComponent,
  M3TextFieldComponent,
} from '../../../../shared/ui';

@Component({
  selector: 'app-agenda-reminders-card',
  standalone: true,
  imports: [
    FormsModule,
    M3CardComponent,
    M3ButtonComponent,
    M3CheckboxComponent,
    M3TextFieldComponent,
  ],
  templateUrl: './agenda-reminders-card.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AgendaRemindersCardComponent {
  readonly recordatorios = input.required<readonly Recordatorio[]>();
  readonly diaCerrado = input<boolean>(false);

  readonly addRequested = output<void>();
  readonly completeReminder = output<string>();
  readonly reopenReminder = output<string>();
  readonly editReminder = output<{ id: string; titulo: string }>();
  readonly deleteReminder = output<string>();
  readonly quickPlan = output<Recordatorio>();

  readonly showCompleted = signal(false);
  readonly editingId = signal<string | null>(null);
  readonly editTitle = signal('');

  readonly canSaveEdit = computed(() => this.editTitle().trim().length > 0);
  readonly pendingReminders = computed(() =>
    this.recordatorios().filter((r) => !r.completado)
  );
  readonly completedReminders = computed(() =>
    this.recordatorios().filter((r) => r.completado)
  );

  startEdit(item: Recordatorio): void {
    this.editingId.set(item.id);
    this.editTitle.set(item.titulo);
  }

  cancelEdit(): void {
    this.editingId.set(null);
  }

  saveEdit(id: string, event?: Event): void {
    event?.preventDefault();
    const titulo = this.editTitle().trim();
    if (!titulo) return;
    this.editReminder.emit({ id, titulo });
    this.editingId.set(null);
  }

  toggleCompleted(): void {
    this.showCompleted.update((v) => !v);
  }
}
