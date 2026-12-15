import { ChangeDetectionStrategy, Component, computed, input, output, signal } from '@angular/core';
import { Recordatorio } from '../../../../core/models/agenda.model';
import {
  M3ButtonComponent,
  M3CardComponent,
  M3CheckboxComponent,
} from '../../../../shared/ui';

@Component({
  selector: 'app-agenda-reminders-card',
  standalone: true,
  imports: [
    M3CardComponent,
    M3ButtonComponent,
    M3CheckboxComponent,
  ],
  templateUrl: './agenda-reminders-card.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AgendaRemindersCardComponent {
  readonly recordatorios = input.required<readonly Recordatorio[]>();
  readonly diaCerrado = input<boolean>(false);

  readonly addRequested = output<void>();
  readonly completeReminder = output<string>();
  readonly quickPlan = output<Recordatorio>();

  readonly showCompleted = signal(false);

  readonly pendingReminders = computed(() =>
    this.recordatorios().filter((r) => !r.completado)
  );
  readonly completedReminders = computed(() =>
    this.recordatorios().filter((r) => r.completado)
  );

  toggleCompleted(): void {
    this.showCompleted.update((v) => !v);
  }
}
