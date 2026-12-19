import { ChangeDetectionStrategy, Component, computed, input, output, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import {
  DiaSemana,
  RutinaDiaria,
  TODOS_LOS_DIAS,
  formatDiasSemanaSummary,
  normalizeDiasSemana,
} from '../../../../core/models/agenda.model';
import {
  M3ButtonComponent,
  M3CardComponent,
  M3TextFieldComponent,
} from '../../../../shared/ui';
import { AgendaWeekdayPickerComponent } from '../agenda-weekday-picker/agenda-weekday-picker.component';

@Component({
  selector: 'app-agenda-routines-card',
  standalone: true,
  imports: [
    FormsModule,
    M3CardComponent,
    M3ButtonComponent,
    M3TextFieldComponent,
    AgendaWeekdayPickerComponent,
  ],
  templateUrl: './agenda-routines-card.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AgendaRoutinesCardComponent {
  readonly rutinas = input.required<readonly RutinaDiaria[]>();
  readonly otherDayRutinas = input<readonly RutinaDiaria[]>([]);
  readonly diaCerrado = input<boolean>(false);

  readonly addRequested = output<void>();
  readonly editRoutine = output<{
    id: string;
    titulo: string;
    seriesTotales: number;
    diasSemana: DiaSemana[];
  }>();
  readonly markSeries = output<string>();
  readonly unmarkSeries = output<string>();
  readonly deleteRoutine = output<string>();
  readonly quickPlan = output<RutinaDiaria>();

  readonly editingId = signal<string | null>(null);
  readonly editTitle = signal('');
  readonly editSeries = signal(1);
  readonly editDiasSemana = signal<DiaSemana[]>([...TODOS_LOS_DIAS]);
  readonly showOtherDays = signal(false);

  readonly canSaveEdit = computed(() => this.editTitle().trim().length > 0);
  readonly completedCount = computed(
    () => this.rutinas().filter((r) => (r.seriesCompletadasHoy ?? 0) >= r.seriesTotales).length
  );

  startEdit(rutina: RutinaDiaria): void {
    this.editingId.set(rutina.id);
    this.editTitle.set(rutina.titulo);
    this.editSeries.set(Math.max(1, rutina.seriesTotales));
    this.editDiasSemana.set(normalizeDiasSemana(rutina.diasSemana));
  }

  cancelEdit(): void {
    this.editingId.set(null);
  }

  saveEdit(id: string): void {
    const titulo = this.editTitle().trim();
    if (!titulo) return;
    this.editRoutine.emit({
      id,
      titulo,
      seriesTotales: this.editSeries(),
      diasSemana: this.editDiasSemana(),
    });
    this.editingId.set(null);
  }

  toggleOtherDays(): void {
    this.showOtherDays.update((v) => !v);
  }

  isCompleted(rutina: RutinaDiaria): boolean {
    return (rutina.seriesCompletadasHoy ?? 0) >= rutina.seriesTotales;
  }

  getDaysSummary(rutina: RutinaDiaria): string | null {
    const summary = formatDiasSemanaSummary(rutina.diasSemana);
    return summary === 'Todos los días' ? null : summary;
  }

  getDaysBadge(rutina: RutinaDiaria): string {
    return formatDiasSemanaSummary(rutina.diasSemana);
  }

  getProgressDots(rutina: RutinaDiaria): boolean[] {
    const total = Math.max(1, Math.min(8, rutina.seriesTotales));
    const done = Math.max(0, Math.min(total, rutina.seriesCompletadasHoy ?? 0));
    return Array.from({ length: total }, (_, idx) => idx < done);
  }

  stepEditSeries(delta: number): void {
    this.editSeries.update((v) => Math.min(12, Math.max(1, v + delta)));
  }
}
