import { ChangeDetectionStrategy, Component, computed, input, output, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RutinaDiaria } from '../../../../core/models/agenda.model';
import {
  M3ButtonComponent,
  M3CardComponent,
  M3DividerComponent,
  M3TextFieldComponent,
} from '../../../../shared/ui';

@Component({
  selector: 'app-agenda-routines-card',
  standalone: true,
  imports: [
    FormsModule,
    M3CardComponent,
    M3DividerComponent,
    M3ButtonComponent,
    M3TextFieldComponent,
  ],
  templateUrl: './agenda-routines-card.component.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AgendaRoutinesCardComponent {
  readonly rutinas = input.required<readonly RutinaDiaria[]>();
  readonly diaCerrado = input<boolean>(false);

  readonly createRoutine = output<{ titulo: string; seriesTotales: number }>();
  readonly markSeries = output<string>();
  readonly deleteRoutine = output<string>();
  readonly quickPlan = output<RutinaDiaria>();

  readonly draftTitle = signal('');
  readonly draftSeries = signal(2);

  readonly canCreate = computed(() => this.draftTitle().trim().length > 0);
  readonly completedCount = computed(
    () => this.rutinas().filter((r) => (r.seriesCompletadasHoy ?? 0) >= r.seriesTotales).length
  );

  isCompleted(rutina: RutinaDiaria): boolean {
    return (rutina.seriesCompletadasHoy ?? 0) >= rutina.seriesTotales;
  }

  getProgressDots(rutina: RutinaDiaria): boolean[] {
    const total = Math.max(1, Math.min(8, rutina.seriesTotales));
    const done = Math.max(0, Math.min(total, rutina.seriesCompletadasHoy ?? 0));
    return Array.from({ length: total }, (_, idx) => idx < done);
  }

  stepSeries(delta: number): void {
    this.draftSeries.update((v) => Math.min(10, Math.max(1, v + delta)));
  }

  onSubmit(event: Event): void {
    event.preventDefault();
    const titulo = this.draftTitle().trim();
    if (!titulo) return;
    this.createRoutine.emit({ titulo, seriesTotales: this.draftSeries() });
    this.draftTitle.set('');
    this.draftSeries.set(2);
  }
}
