import { ChangeDetectionStrategy, Component, input } from '@angular/core';
import { M3CircularProgressComponent, M3LinearProgressComponent } from '../../../shared/ui';
import { PeriodAnalyticsSnapshot } from '../models/dashboard.model';

@Component({
  selector: 'app-dashboard-harmony-card',
  standalone: true,
  imports: [M3CircularProgressComponent, M3LinearProgressComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <section
      aria-labelledby="dashboard-harmony-heading"
      class="h-full rounded-m3-xl-inc bg-surface-box m3-ceramic-surface p-6 sm:p-8 flex flex-col justify-between gap-6">
      <div class="flex flex-col gap-1">
        <h2 id="dashboard-harmony-heading" class="text-headline-sm font-medium tracking-tight text-main">
          Armonía circadiana
        </h2>
        <p class="text-[14px] text-muted leading-relaxed">
          {{ snapshot().harmonyCaption }}
        </p>
      </div>

      <!-- Indicador circular M3 Expressive Wavy -->
      <div class="flex flex-col items-center justify-center py-2">
        <div class="relative flex items-center justify-center">
          <m3-circular-progress
            [value]="snapshot().harmonyScore"
            [wavy]="true"
            color="tertiary"
            size="lg"
            [diameter]="156"
            [ariaLabel]="'Índice de armonía circadiana: ' + snapshot().harmonyScore + ' por ciento'" />
          <div class="absolute inset-0 flex flex-col items-center justify-center text-center pointer-events-none">
            <span class="font-serif text-4xl font-normal text-main tracking-tight leading-none tabular-nums">
              {{ snapshot().harmonyScore }}<span class="text-xl text-tertiary">%</span>
            </span>
            <span class="text-[13px] text-muted mt-1 font-medium">Alineación</span>
          </div>
        </div>
      </div>

      <!-- 4 pilares tonales sin cajas anidadas -->
      <div class="flex flex-col gap-4">
        @for (pillar of snapshot().pillars; track pillar.id) {
          <div class="flex flex-col gap-1.5">
            <div class="flex items-center justify-between gap-2 text-[13px]">
              <span class="inline-flex items-center gap-2 font-medium text-main min-w-0">
                <span
                  class="material-symbols-rounded text-[18px] shrink-0"
                  [class.text-tertiary]="pillar.color === 'tertiary'"
                  [class.text-primary]="pillar.color === 'primary'"
                  [class.text-secondary]="pillar.color === 'secondary'"
                  aria-hidden="true">
                  {{ pillar.icon }}
                </span>
                <span class="truncate">{{ pillar.label }}</span>
              </span>
              <span class="text-muted tabular-nums shrink-0">{{ pillar.detail }}</span>
            </div>
            <m3-linear-progress
              [wavy]="true"
              [value]="pillar.value"
              [color]="pillar.color"
              [ariaLabel]="pillar.label + ': ' + pillar.value + ' por ciento'" />
          </div>
        }
      </div>
    </section>
  `,
})
export class DashboardHarmonyCardComponent {
  readonly snapshot = input.required<PeriodAnalyticsSnapshot>();
}
