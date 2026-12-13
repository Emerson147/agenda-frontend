import { ChangeDetectionStrategy, Component, computed, input, output, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Recordatorio } from '../../../../core/models/agenda.model';
import {
  M3ButtonComponent,
  M3CardComponent,
  M3CheckboxComponent,
  M3DividerComponent,
  M3TextFieldComponent,
} from '../../../../shared/ui';

@Component({
  selector: 'app-agenda-reminders-card',
  standalone: true,
  imports: [
    FormsModule,
    M3CardComponent,
    M3DividerComponent,
    M3ButtonComponent,
    M3CheckboxComponent,
    M3TextFieldComponent,
  ],
  templateUrl: './agenda-reminders-card.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    class: 'flex flex-col flex-1',
  },
})
export class AgendaRemindersCardComponent {
  readonly recordatorios = input.required<readonly Recordatorio[]>();
  readonly diaCerrado = input<boolean>(false);

  readonly createReminder = output<string>();
  readonly completeReminder = output<string>();
  readonly quickPlan = output<Recordatorio>();

  readonly draft = signal('');
  readonly canSubmit = computed(() => this.draft().trim().length > 0);
  readonly pendingCount = computed(
    () => this.recordatorios().filter((r) => !r.completado).length
  );

  onSubmit(event: Event): void {
    event.preventDefault();
    const text = this.draft().trim();
    if (!text) return;
    this.createReminder.emit(text);
    this.draft.set('');
  }
}
