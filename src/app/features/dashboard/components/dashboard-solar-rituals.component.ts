import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';
import { SolarRitual } from '../models/dashboard.model';

@Component({
  selector: 'app-dashboard-solar-rituals',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <section
      aria-labelledby="dashboard-rituals-heading"
      class="h-full rounded-m3-xl-inc bg-surface-box m3-ceramic-surface p-6 sm:p-8 flex flex-col justify-between gap-6">
      <div class="flex flex-col gap-5">
        <div class="flex items-start justify-between gap-3">
          <div class="flex flex-col gap-1">
            <h2 id="dashboard-rituals-heading" class="text-headline-sm font-medium tracking-tight text-main">
              Rituales solares
            </h2>
            <p class="text-[14px] text-muted">
              Marca tus pausas del día para mantener una cadencia sostenible.
            </p>
          </div>
          <span class="text-[13px] font-semibold text-tertiary tabular-nums shrink-0 pt-1">
            {{ completedToday() }}/{{ rituals().length }} hoy
          </span>
        </div>

        <ul class="flex flex-col divide-y divide-outline-sub/45" role="list">
          @for (ritual of rituals(); track ritual.id) {
            <li class="py-3.5 first:pt-1 last:pb-1 flex items-start justify-between gap-3">
              <div class="min-w-0 flex-1 flex flex-col gap-1.5">
                <div class="flex items-center gap-2">
                  <span
                    class="material-symbols-rounded text-[18px] shrink-0"
                    [class.text-tertiary]="ritual.completedToday"
                    [class.text-muted]="!ritual.completedToday"
                    aria-hidden="true">
                    {{ ritual.icon }}
                  </span>
                  <span class="text-body-md font-medium text-main">{{ ritual.label }}</span>
                  <span class="text-[13px] text-muted tabular-nums">{{ ritual.window }}</span>
                </div>

                <p class="text-[13px] text-muted leading-snug">
                  {{ ritual.habitSummary }}
                </p>

                <div
                  class="flex items-center gap-1.5 pt-0.5"
                  role="img"
                  [attr.aria-label]="ritual.label + ': ' + countCompletedDays(ritual) + ' de 7 días completados'">
                  @for (done of ritual.priorDays; track $index) {
                    <span
                      class="w-3 h-3 rounded-full transition-colors m3-transition-fast"
                      [class.bg-tertiary]="done"
                      [class.bg-surface-highest]="!done">
                    </span>
                  }
                  <span
                    class="w-3 h-3 rounded-full ring-2 ring-offset-1 ring-offset-surface-box transition-colors m3-transition-fast"
                    [class.bg-primary]="ritual.completedToday"
                    [class.ring-primary]="ritual.completedToday"
                    [class.bg-surface-highest]="!ritual.completedToday"
                    [class.ring-outline-sub]="!ritual.completedToday">
                  </span>
                </div>
              </div>

              <button
                type="button"
                (click)="toggleToday.emit(ritual.id)"
                [attr.aria-pressed]="ritual.completedToday"
                [attr.aria-label]="(ritual.completedToday ? 'Desmarcar ritual ' : 'Completar ritual ') + ritual.label + ' de hoy'"
                class="state-layer focus-ring-m3 touch-target-48 relative h-10 px-3.5 rounded-full hover:rounded-m3-lg active:rounded-m3-md inline-flex items-center gap-1.5 text-[13px] font-medium shrink-0 transition-[background-color,color,border-radius,transform] duration-m3-short4 ease-m3-spring-fast-spatial cursor-pointer"
                [class.bg-tertiary-box]="ritual.completedToday"
                [class.text-on-tertiary-box]="ritual.completedToday"
                [class.bg-surface-low]="!ritual.completedToday"
                [class.text-muted]="!ritual.completedToday"
                [class.hover:text-main]="!ritual.completedToday">
                <span class="material-symbols-rounded text-[18px] z-10 pointer-events-none" aria-hidden="true">
                  {{ ritual.completedToday ? 'check' : 'radio_button_unchecked' }}
                </span>
                <span class="z-10 pointer-events-none">
                  {{ ritual.completedToday ? 'Hecho' : 'Marcar' }}
                </span>
              </button>
            </li>
          }
        </ul>
      </div>

      <div class="pt-4 border-t border-outline-sub/45 flex items-center justify-between gap-3 text-[13px]">
        <span class="text-muted">
          Cadencia sostenida: <strong class="font-semibold text-main tabular-nums">{{ calmStreakDays() }} días</strong>
        </span>
        <span class="text-muted tabular-nums">{{ ritualsPercent() }}% semanal</span>
      </div>
    </section>
  `,
})
export class DashboardSolarRitualsComponent {
  readonly rituals = input.required<readonly SolarRitual[]>();
  readonly completedToday = input.required<number>();
  readonly ritualsPercent = input.required<number>();
  readonly calmStreakDays = input.required<number>();

  readonly toggleToday = output<SolarRitual['id']>();

  countCompletedDays(ritual: SolarRitual): number {
    return ritual.priorDays.filter(Boolean).length + (ritual.completedToday ? 1 : 0);
  }
}
