import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import { TareaEnfoque } from '../../../../core/models/tarea-enfoque.model';

@Component({
  selector: 'app-sidebar-focus-card',
  standalone: true,
  imports: [RouterLink],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <a routerLink="/sanctuary" [class]="cardClass()">
      <div class="flex items-center justify-between gap-2 mb-1.5 relative z-10 pointer-events-none">
        <span
          class="inline-flex items-center gap-1.5 text-[12.5px] font-medium"
          [class.text-on-tertiary-box]="isPomodoroActivo()"
          [class.text-muted]="!isPomodoroActivo()">
          @if (isPomodoroActivo()) {
            <span class="relative flex h-2 w-2 shrink-0" aria-hidden="true">
              <span class="motion-safe:animate-ping absolute inline-flex h-full w-full rounded-full bg-tertiary opacity-75"></span>
              <span class="relative inline-flex rounded-full h-2 w-2 bg-tertiary"></span>
            </span>
            Enfoque activo
          } @else if (task()) {
            <span class="material-symbols-rounded text-[15px] leading-none text-tertiary" aria-hidden="true">spa</span>
            Próximo foco
          } @else {
            <span class="material-symbols-rounded text-[15px] leading-none text-muted" aria-hidden="true">self_improvement</span>
            Ritmo Pomodoro
          }
        </span>
        <span
          class="text-[12px] tabular-nums font-medium"
          [class.text-on-tertiary-box]="isPomodoroActivo()"
          [class.opacity-80]="isPomodoroActivo()"
          [class.text-muted]="!isPomodoroActivo()">
          {{ cadenceLabel() }}
        </span>
      </div>

      @if (task(); as activeTask) {
        <p
          class="text-[14px] leading-snug font-medium truncate relative z-10 pointer-events-none"
          [class.text-on-tertiary-box]="isPomodoroActivo()"
          [class.text-main]="!isPomodoroActivo()">
          {{ activeTask.titulo }}
        </p>

        <div class="flex items-center justify-between gap-2 mt-2 relative z-10 pointer-events-none">
          <div class="flex items-center gap-2 min-w-0">
            <span class="inline-flex items-center gap-1" aria-hidden="true">
              @for (done of cycleDots(); track $index) {
                <span
                  class="w-1.5 h-1.5 rounded-full transition-colors"
                  [class.bg-on-tertiary-box]="isPomodoroActivo() && done"
                  [class.bg-tertiary]="!isPomodoroActivo() && done"
                  [class.opacity-30]="!done"
                  [class.bg-muted]="!done">
                </span>
              }
            </span>
            <span
              class="text-[12px] tabular-nums"
              [class.text-on-tertiary-box]="isPomodoroActivo()"
              [class.opacity-80]="isPomodoroActivo()"
              [class.text-muted]="!isPomodoroActivo()">
              {{ activeTask.pomodorosCompletados ?? 0 }}/{{ activeTask.pomodorosEstimados }} ciclos
            </span>
          </div>

          <span
            class="material-symbols-rounded text-[15px] leading-none opacity-45 group-hover:opacity-95 group-hover:translate-x-0.5 transition-[opacity,transform] duration-m3-short4 ease-m3-spring-fast-spatial shrink-0"
            [class.text-on-tertiary-box]="isPomodoroActivo()"
            [class.text-muted]="!isPomodoroActivo()"
            aria-hidden="true">
            arrow_forward
          </span>
        </div>
      } @else {
        <p
          class="text-[12.5px] leading-snug relative z-10 pointer-events-none"
          [class.text-on-tertiary-box]="isPomodoroActivo()"
          [class.text-main]="!isPomodoroActivo()"
          [class.opacity-85]="!isPomodoroActivo()">
          Define una intención en Santuario
        </p>
      }
    </a>
  `,
})
export class SidebarFocusCardComponent {
  readonly task = input<TareaEnfoque | null>(null);
  readonly isPomodoroActivo = input<boolean>(false);
  readonly cadenceLabel = input.required<string>();
  readonly ceramic = input<boolean>(false);

  readonly cycleDots = computed<readonly boolean[]>(() => {
    const active = this.task();
    if (!active) return [];
    const total = Math.min(8, Math.max(1, active.pomodorosEstimados || 1));
    const completed = Math.max(0, active.pomodorosCompletados ?? 0);
    return Array.from({ length: total }, (_, index) => index < completed);
  });

  readonly cardClass = computed(() => {
    const base =
      'group state-layer focus-ring-m3 block p-3.5 transition-[background-color,border-radius,box-shadow,transform] duration-m3-short4 ease-m3-spring-fast-spatial active:scale-[0.985] cursor-pointer overflow-hidden ';
    const shape = this.ceramic()
      ? 'rounded-m3-xl hover:rounded-m3-lg-inc '
      : 'rounded-m3-lg-inc hover:rounded-m3-xl ';
    const tone = this.isPomodoroActivo()
      ? 'bg-tertiary-box text-on-tertiary-box'
      : this.ceramic()
        ? 'bg-surface-low hover:bg-surface-high m3-ceramic-surface shadow-m3-level1'
        : 'bg-surface-box hover:bg-surface-high';
    return base + shape + tone;
  });
}
