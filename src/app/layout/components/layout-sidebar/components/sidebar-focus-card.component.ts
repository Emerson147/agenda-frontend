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
          class="inline-flex items-center gap-1.5 text-[13px] font-medium"
          [class.text-on-tertiary-box]="isPomodoroActivo()"
          [class.text-muted]="!isPomodoroActivo()">
          @if (isPomodoroActivo()) {
            <span class="relative flex h-2 w-2 shrink-0" aria-hidden="true">
              <span class="motion-safe:animate-ping absolute inline-flex h-full w-full rounded-full bg-tertiary opacity-75"></span>
              <span class="relative inline-flex rounded-full h-2 w-2 bg-tertiary"></span>
            </span>
            Enfoque activo
          } @else if (task()) {
            <span class="material-symbols-rounded text-[16px] text-tertiary" aria-hidden="true">spa</span>
            Foco en pausa
          } @else {
            <span class="material-symbols-rounded text-[16px] text-muted" aria-hidden="true">self_improvement</span>
            Ritmo Pomodoro
          }
        </span>
        <span
          class="text-[13px] tabular-nums font-medium"
          [class.text-on-tertiary-box]="isPomodoroActivo()"
          [class.opacity-80]="isPomodoroActivo()"
          [class.text-muted]="!isPomodoroActivo()">
          {{ cadenceLabel() }}
        </span>
      </div>

      @if (task(); as activeTask) {
        <p
          class="text-body-md font-medium truncate relative z-10 pointer-events-none"
          [class.text-on-tertiary-box]="isPomodoroActivo()"
          [class.text-main]="!isPomodoroActivo()">
          {{ activeTask.titulo }}
        </p>
        <p
          class="text-[13px] mt-0.5 tabular-nums relative z-10 pointer-events-none"
          [class.text-on-tertiary-box]="isPomodoroActivo()"
          [class.opacity-80]="isPomodoroActivo()"
          [class.text-muted]="!isPomodoroActivo()">
          {{ activeTask.pomodorosCompletados ?? 0 }}/{{ activeTask.pomodorosEstimados }} ciclos completados
        </p>
      } @else {
        <p
          class="text-[13px] leading-snug relative z-10 pointer-events-none"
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
