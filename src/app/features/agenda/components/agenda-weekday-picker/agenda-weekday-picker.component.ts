import { ChangeDetectionStrategy, Component, input, model, output } from '@angular/core';
import {
  DIAS_LABORALES,
  DIA_SEMANA_FULL,
  DIA_SEMANA_SHORT,
  DiaSemana,
  TODOS_LOS_DIAS,
} from '../../../../core/models/agenda.model';

const TRES_DIAS: readonly DiaSemana[] = ['LUN', 'MIE', 'VIE'];

@Component({
  selector: 'app-agenda-weekday-picker',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="flex flex-col gap-2" role="group" [attr.aria-label]="label()">
      <div class="flex flex-wrap items-center justify-between gap-2">
        <span class="text-[13px] font-medium text-muted">{{ label() }}</span>

        <div class="inline-flex items-center gap-1">
          <button
            type="button"
            (click)="applyPreset('ALL')"
            [attr.aria-pressed]="isPresetActive('ALL')"
            [class]="presetClass('ALL')">
            Todos
          </button>
          <button
            type="button"
            (click)="applyPreset('WEEKDAYS')"
            [attr.aria-pressed]="isPresetActive('WEEKDAYS')"
            [class]="presetClass('WEEKDAYS')">
            L–V
          </button>
          <button
            type="button"
            (click)="applyPreset('MWF')"
            [attr.aria-pressed]="isPresetActive('MWF')"
            [class]="presetClass('MWF')">
            L·X·V
          </button>
        </div>
      </div>

      <div class="grid grid-cols-7 gap-1.5">
        @for (dia of allDays; track dia) {
          <button
            type="button"
            [attr.aria-label]="getFullLabel(dia)"
            [attr.aria-pressed]="isSelected(dia)"
            (click)="toggleDay(dia)"
            [class]="dayButtonClass(dia)">
            {{ getShortLabel(dia) }}
          </button>
        }
      </div>
    </div>
  `,
})
export class AgendaWeekdayPickerComponent {
  readonly label = input<string>('Días de la semana');
  readonly value = model<DiaSemana[]>([...TODOS_LOS_DIAS]);
  readonly valueChange = output<DiaSemana[]>();

  readonly allDays = TODOS_LOS_DIAS;

  isSelected(dia: DiaSemana): boolean {
    return this.value().includes(dia);
  }

  getShortLabel(dia: DiaSemana): string {
    return DIA_SEMANA_SHORT[dia];
  }

  getFullLabel(dia: DiaSemana): string {
    return DIA_SEMANA_FULL[dia];
  }

  toggleDay(dia: DiaSemana): void {
    const current = this.value();
    if (current.includes(dia)) {
      if (current.length <= 1) return;
      const next = TODOS_LOS_DIAS.filter((d) => current.includes(d) && d !== dia);
      this.commit(next);
      return;
    }
    const next = TODOS_LOS_DIAS.filter((d) => current.includes(d) || d === dia);
    this.commit(next);
  }

  applyPreset(preset: 'ALL' | 'WEEKDAYS' | 'MWF'): void {
    if (preset === 'ALL') {
      this.commit([...TODOS_LOS_DIAS]);
      return;
    }
    if (preset === 'WEEKDAYS') {
      this.commit([...DIAS_LABORALES]);
      return;
    }
    this.commit([...TRES_DIAS]);
  }

  isPresetActive(preset: 'ALL' | 'WEEKDAYS' | 'MWF'): boolean {
    const target =
      preset === 'ALL' ? TODOS_LOS_DIAS : preset === 'WEEKDAYS' ? DIAS_LABORALES : TRES_DIAS;
    const current = this.value();
    return current.length === target.length && target.every((d) => current.includes(d));
  }

  presetClass(preset: 'ALL' | 'WEEKDAYS' | 'MWF'): string {
    const base =
      'state-layer focus-ring-m3 h-7 px-2.5 text-[12px] font-medium transition-[background-color,color,border-radius] duration-m3-short4 ease-m3-spring-fast-spatial cursor-pointer';
    return this.isPresetActive(preset)
      ? `${base} rounded-full bg-sec-box text-on-sec-box`
      : `${base} rounded-m3-md bg-surface-box text-muted hover:text-main`;
  }

  dayButtonClass(dia: DiaSemana): string {
    const base =
      'state-layer focus-ring-m3 h-10 w-full text-[13px] font-medium border transition-[background-color,color,border-color,border-radius] duration-m3-short4 ease-m3-spring-fast-spatial cursor-pointer';
    return this.isSelected(dia)
      ? `${base} rounded-full bg-tertiary-box text-on-tertiary-box border-tertiary font-semibold`
      : `${base} rounded-m3-md bg-surface-box text-muted border-transparent hover:bg-surface-high hover:text-main`;
  }

  private commit(next: DiaSemana[]): void {
    this.value.set(next);
    this.valueChange.emit(next);
  }
}
