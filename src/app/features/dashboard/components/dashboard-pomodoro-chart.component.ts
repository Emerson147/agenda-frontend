import { ChangeDetectionStrategy, Component, computed, effect, input, signal } from '@angular/core';
import { PeriodAnalyticsSnapshot, StudyBarPoint, formatDashboardDuration } from '../models/dashboard.model';

@Component({
  selector: 'app-dashboard-pomodoro-chart',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <section
      aria-labelledby="dashboard-study-heading"
      class="h-full rounded-m3-xl-inc bg-surface-low p-6 sm:p-8 flex flex-col justify-between gap-6">
      <div class="flex flex-wrap items-start justify-between gap-4">
        <div class="flex flex-col gap-1">
          <h2 id="dashboard-study-heading" class="text-headline-sm font-medium tracking-tight text-main">
            Estudio Pomodoro
          </h2>
          <p class="text-[14px] text-muted">
            Distribución de bloques completados en el periodo seleccionado.
          </p>
        </div>

        @if (selectedPoint(); as point) {
          <div class="text-start sm:text-end">
            <p class="text-[13px] text-muted font-medium">{{ point.fullLabel }}</p>
            <p class="text-title-md font-semibold text-main tabular-nums">
              {{ formatDuration(point.minutes) }}
              <span class="text-[13px] font-normal text-muted">· {{ point.blocks }} bloques</span>
            </p>
          </div>
        }
      </div>

      <!-- Gráfico de barras cápsula M3 Expressive -->
      <div
        class="h-48 pt-4 flex items-end gap-2 sm:gap-3"
        role="group"
        aria-label="Barras de enfoque por intervalo">
        @for (point of snapshot().studySeries; track point.id) {
          <button
            type="button"
            (click)="selectBar(point.id)"
            [attr.aria-pressed]="selectedId() === point.id"
            [attr.aria-label]="point.fullLabel + ': ' + formatDuration(point.minutes) + ', ' + point.blocks + ' bloques'"
            class="group focus-ring-m3 flex-1 h-full flex flex-col items-center justify-end gap-2.5 rounded-m3-lg cursor-pointer outline-none">
            <div class="w-full flex-1 flex items-end justify-center">
              <div
                class="w-full max-w-12 rounded-t-m3-lg rounded-b-m3-xs group-hover:rounded-t-m3-xl transition-[height,background-color,border-radius,transform] duration-m3-medium1 ease-m3-spring-fast-spatial group-active:scale-x-95"
                [style.height.%]="barHeightPercent(point)"
                [class.bg-primary]="selectedId() === point.id"
                [class.bg-tertiary]="selectedId() !== point.id && point.isCurrent"
                [class.bg-sec-box]="selectedId() !== point.id && !point.isCurrent"
                [class.group-hover:bg-primary-box]="selectedId() !== point.id && !point.isCurrent">
              </div>
            </div>
            <span
              class="text-[13px] tabular-nums transition-colors m3-transition-fast"
              [class.font-semibold]="selectedId() === point.id || point.isCurrent"
              [class.text-main]="selectedId() === point.id || point.isCurrent"
              [class.text-muted]="selectedId() !== point.id && !point.isCurrent">
              {{ point.label }}
            </span>
          </button>
        }
      </div>

      <!-- Resumen limpio en tipografía sin cajas anidadas -->
      <div class="pt-4 border-t border-outline-sub/45 grid grid-cols-3 gap-4">
        <div class="flex flex-col gap-0.5">
          <span class="text-[13px] text-muted">Tiempo total</span>
          <span class="font-serif text-headline-sm text-main tabular-nums leading-tight">
            {{ formatDuration(snapshot().totalStudyMinutes) }}
          </span>
        </div>
        <div class="flex flex-col gap-0.5">
          <span class="text-[13px] text-muted">Bloques</span>
          <span class="font-serif text-headline-sm text-main tabular-nums leading-tight">
            {{ snapshot().totalBlocks }}
          </span>
        </div>
        <div class="flex flex-col gap-0.5">
          <span class="text-[13px] text-muted">Reposo protegido</span>
          <span class="font-serif text-headline-sm text-tertiary tabular-nums leading-tight">
            {{ snapshot().protectedHours }}h
          </span>
        </div>
      </div>
    </section>
  `,
})
export class DashboardPomodoroChartComponent {
  readonly snapshot = input.required<PeriodAnalyticsSnapshot>();

  readonly selectedId = signal<string>('');

  readonly maxMinutes = computed(() => {
    const peak = this.snapshot().studySeries.reduce((max, p) => Math.max(max, p.minutes), 0);
    return Math.max(peak, 25);
  });

  readonly selectedPoint = computed<StudyBarPoint | null>(() => {
    const series = this.snapshot().studySeries;
    return series.find((p) => p.id === this.selectedId()) ?? series[series.length - 1] ?? null;
  });

  constructor() {
    effect(() => {
      const series = this.snapshot().studySeries;
      if (!series.some((p) => p.id === this.selectedId())) {
        const current = series.find((p) => p.isCurrent) ?? series[series.length - 1];
        if (current) {
          this.selectedId.set(current.id);
        }
      }
    });
  }

  selectBar(id: string): void {
    this.selectedId.set(id);
  }

  barHeightPercent(point: StudyBarPoint): number {
    if (point.minutes <= 0) return 10;
    return Math.max(14, Math.round((point.minutes / this.maxMinutes()) * 100));
  }

  readonly formatDuration = formatDashboardDuration;
}
