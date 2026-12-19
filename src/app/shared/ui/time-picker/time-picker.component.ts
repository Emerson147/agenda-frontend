import {
  ChangeDetectionStrategy,
  Component,
  computed,
  input,
  model,
  output,
  signal,
} from '@angular/core';

export type M3TimePeriod = 'AM' | 'PM';

export interface ParsedTime12h {
  readonly hour24: number;
  readonly hour12: number;
  readonly minute: number;
  readonly period: M3TimePeriod;
}

export function parseTime24h(value: string): ParsedTime12h {
  const match = /^(\d{1,2}):(\d{1,2})$/.exec((value ?? '').trim());
  const rawHour = match ? Number(match[1]) : 8;
  const rawMinute = match ? Number(match[2]) : 0;
  const hour24 = Number.isFinite(rawHour) ? Math.min(23, Math.max(0, rawHour)) : 8;
  const minute = Number.isFinite(rawMinute) ? Math.min(59, Math.max(0, rawMinute)) : 0;
  const period: M3TimePeriod = hour24 >= 12 ? 'PM' : 'AM';
  const hour12 = hour24 % 12 === 0 ? 12 : hour24 % 12;
  return { hour24, hour12, minute, period };
}

export function formatTime24h(hour12: number, minute: number, period: M3TimePeriod): string {
  const clampedHour12 = Math.min(12, Math.max(1, Math.round(hour12)));
  const clampedMinute = Math.min(59, Math.max(0, Math.round(minute)));
  let hour24 = clampedHour12 % 12;
  if (period === 'PM') {
    hour24 += 12;
  }
  return `${String(hour24).padStart(2, '0')}:${String(clampedMinute).padStart(2, '0')}`;
}

@Component({
  selector: 'm3-time-picker',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="flex flex-col gap-3" role="group" [attr.aria-label]="label()">
      <span class="text-[13px] font-medium text-muted">{{ label() }}</span>

      <!-- Material 3 Expressive Time Input: tactile HH : MM containers + stacked AM/PM selector -->
      <div class="flex flex-wrap items-center gap-3">
        <div class="inline-flex items-center gap-1.5">
          <!-- Hour box -->
          <div class="flex flex-col items-center gap-1">
            <div [class]="fieldBoxClass('hour')">
              <input
                type="text"
                inputmode="numeric"
                maxlength="2"
                aria-label="Hora"
                [value]="hourDisplay()"
                (focus)="onFieldFocus('hour', $event)"
                (blur)="onHourBlur($event)"
                (input)="onHourInput($event)"
                (keydown)="onHourKeydown($event)"
                class="w-full h-full bg-transparent text-center text-[28px] font-medium tabular-nums outline-none selection:bg-tertiary/25" />
            </div>

            <div class="inline-flex items-center gap-1">
              <button
                type="button"
                aria-label="Reducir hora"
                (click)="stepHour(-1)"
                class="state-layer focus-ring-m3 w-8 h-6 rounded-full bg-surface-box text-muted hover:text-main grid place-items-center cursor-pointer">
                <span class="material-symbols-rounded text-[16px]" aria-hidden="true">remove</span>
              </button>
              <button
                type="button"
                aria-label="Aumentar hora"
                (click)="stepHour(1)"
                class="state-layer focus-ring-m3 w-8 h-6 rounded-full bg-surface-box text-muted hover:text-main grid place-items-center cursor-pointer">
                <span class="material-symbols-rounded text-[16px]" aria-hidden="true">add</span>
              </button>
            </div>
          </div>

          <span class="text-[28px] font-medium text-muted pb-7 select-none" aria-hidden="true">:</span>

          <!-- Minute box -->
          <div class="flex flex-col items-center gap-1">
            <div [class]="fieldBoxClass('minute')">
              <input
                type="text"
                inputmode="numeric"
                maxlength="2"
                aria-label="Minutos"
                [value]="minuteDisplay()"
                (focus)="onFieldFocus('minute', $event)"
                (blur)="onMinuteBlur($event)"
                (input)="onMinuteInput($event)"
                (keydown)="onMinuteKeydown($event)"
                class="w-full h-full bg-transparent text-center text-[28px] font-medium tabular-nums outline-none selection:bg-tertiary/25" />
            </div>

            <div class="inline-flex items-center gap-1">
              <button
                type="button"
                aria-label="Reducir 5 minutos"
                (click)="stepMinute(-5)"
                class="state-layer focus-ring-m3 w-8 h-6 rounded-full bg-surface-box text-muted hover:text-main grid place-items-center cursor-pointer">
                <span class="material-symbols-rounded text-[16px]" aria-hidden="true">remove</span>
              </button>
              <button
                type="button"
                aria-label="Aumentar 5 minutos"
                (click)="stepMinute(5)"
                class="state-layer focus-ring-m3 w-8 h-6 rounded-full bg-surface-box text-muted hover:text-main grid place-items-center cursor-pointer">
                <span class="material-symbols-rounded text-[16px]" aria-hidden="true">add</span>
              </button>
            </div>
          </div>
        </div>

        <!-- Iconic M3 Stacked AM / PM Toggle (shown only in 12h mode) -->
        @if (format() === '12h') {
          <div
            class="flex flex-col h-[64px] mb-7 rounded-m3-md border border-outline-sub overflow-hidden shrink-0"
            role="group"
            aria-label="Periodo del día">
            <button
              type="button"
              [attr.aria-pressed]="parsed().period === 'AM'"
              (click)="setPeriod('AM')"
              class="state-layer focus-ring-m3 flex-1 px-3.5 text-[13px] font-semibold tracking-wide transition-colors m3-transition-fast cursor-pointer border-b border-outline-sub/70"
              [class.bg-tertiary-box]="parsed().period === 'AM'"
              [class.text-on-tertiary-box]="parsed().period === 'AM'"
              [class.bg-surface-low]="parsed().period !== 'AM'"
              [class.text-muted]="parsed().period !== 'AM'">
              AM
            </button>
            <button
              type="button"
              [attr.aria-pressed]="parsed().period === 'PM'"
              (click)="setPeriod('PM')"
              class="state-layer focus-ring-m3 flex-1 px-3.5 text-[13px] font-semibold tracking-wide transition-colors m3-transition-fast cursor-pointer"
              [class.bg-tertiary-box]="parsed().period === 'PM'"
              [class.text-on-tertiary-box]="parsed().period === 'PM'"
              [class.bg-surface-low]="parsed().period !== 'PM'"
              [class.text-muted]="parsed().period !== 'PM'">
              PM
            </button>
          </div>
        }
      </div>

      <!-- Quick tactile hour chips (single crisp 4-column row on mobile & desktop) -->
      @if (presets().length > 0) {
        <div class="grid grid-cols-4 gap-1.5" role="group" aria-label="Horarios rápidos">
          @for (slot of presets(); track slot) {
            <button
              type="button"
              [attr.aria-pressed]="value() === slot"
              (click)="selectPreset(slot)"
              class="state-layer focus-ring-m3 h-8 px-1.5 sm:px-2.5 text-[12px] sm:text-[13px] whitespace-nowrap tabular-nums text-center transition-[background-color,color,border-radius] duration-m3-short4 ease-m3-spring-fast-spatial cursor-pointer"
              [class.rounded-full]="value() === slot"
              [class.bg-sec-box]="value() === slot"
              [class.text-on-sec-box]="value() === slot"
              [class.font-semibold]="value() === slot"
              [class.rounded-m3-md]="value() !== slot"
              [class.bg-surface-box]="value() !== slot"
              [class.text-muted]="value() !== slot"
              [class.hover:text-main]="value() !== slot">
              {{ formatChipLabel(slot) }}
            </button>
          }
        </div>
      }
    </div>
  `,
})
export class M3TimePickerComponent {
  readonly value = model<string>('08:00');
  readonly label = input<string>('Hora programada');
  readonly presets = input<readonly string[]>([]);
  readonly format = input<'12h' | '24h'>('12h');

  readonly valueChange = output<string>();

  readonly activeField = signal<'hour' | 'minute' | null>(null);
  private readonly hourDraft = signal<string | null>(null);
  private readonly minuteDraft = signal<string | null>(null);

  readonly parsed = computed(() => parseTime24h(this.value()));

  readonly hourDisplay = computed(() => {
    const draft = this.hourDraft();
    if (draft !== null) return draft;
    const hourVal = this.format() === '24h' ? this.parsed().hour24 : this.parsed().hour12;
    return String(hourVal).padStart(2, '0');
  });

  readonly minuteDisplay = computed(() => {
    const draft = this.minuteDraft();
    if (draft !== null) return draft;
    return String(this.parsed().minute).padStart(2, '0');
  });

  fieldBoxClass(field: 'hour' | 'minute'): string {
    const base =
      'w-[76px] h-[64px] rounded-m3-lg border flex items-center justify-center transition-[background-color,border-color,box-shadow,border-radius] duration-m3-short4 ease-m3-spring-fast-spatial';
    return this.activeField() === field
      ? `${base} bg-tertiary-box text-on-tertiary-box border-tertiary ring-2 ring-tertiary/30`
      : `${base} bg-surface-high text-main border-transparent hover:bg-surface-highest`;
  }

  onFieldFocus(field: 'hour' | 'minute', event: FocusEvent): void {
    this.activeField.set(field);
    const inputEl = event.target as HTMLInputElement | null;
    inputEl?.select();
  }

  onHourInput(event: Event): void {
    const inputEl = event.target as HTMLInputElement;
    const digits = inputEl.value.replace(/\D/g, '').slice(0, 2);
    inputEl.value = digits;
    this.hourDraft.set(digits);

    if (digits.length === 2) {
      const parsedNum = Number(digits);
      if (this.format() === '24h') {
        if (parsedNum >= 0 && parsedNum <= 23) {
          this.commitValue(
            `${String(parsedNum).padStart(2, '0')}:${String(this.parsed().minute).padStart(2, '0')}`
          );
        }
      } else if (parsedNum >= 1 && parsedNum <= 12) {
        this.emitTime(parsedNum, this.parsed().minute, this.parsed().period);
      }
    }
  }

  onHourBlur(event: FocusEvent): void {
    this.activeField.set(null);
    const inputEl = event.target as HTMLInputElement;
    const raw = inputEl.value.replace(/\D/g, '');
    const num = Number(raw);
    this.hourDraft.set(null);

    if (!raw || !Number.isFinite(num)) return;

    if (this.format() === '24h') {
      const clamped = Math.min(23, Math.max(0, num));
      this.commitValue(
        `${String(clamped).padStart(2, '0')}:${String(this.parsed().minute).padStart(2, '0')}`
      );
      return;
    }

    if (num >= 1 && num <= 12) {
      this.emitTime(num, this.parsed().minute, this.parsed().period);
    } else if (num > 12 && num <= 23) {
      // Convenience: if user typed 24h value like 14, auto-convert to 02 PM
      const converted = parseTime24h(`${num}:${this.parsed().minute}`);
      this.emitTime(converted.hour12, converted.minute, converted.period);
    }
  }

  onHourKeydown(event: KeyboardEvent): void {
    if (event.key === 'ArrowUp') {
      event.preventDefault();
      this.stepHour(1);
    } else if (event.key === 'ArrowDown') {
      event.preventDefault();
      this.stepHour(-1);
    }
  }

  onMinuteInput(event: Event): void {
    const inputEl = event.target as HTMLInputElement;
    const digits = inputEl.value.replace(/\D/g, '').slice(0, 2);
    inputEl.value = digits;
    this.minuteDraft.set(digits);

    if (digits.length === 2) {
      const parsedNum = Number(digits);
      if (parsedNum >= 0 && parsedNum <= 59) {
        this.emitTime(this.parsed().hour12, parsedNum, this.parsed().period);
      }
    }
  }

  onMinuteBlur(event: FocusEvent): void {
    this.activeField.set(null);
    const inputEl = event.target as HTMLInputElement;
    const raw = inputEl.value.replace(/\D/g, '');
    this.minuteDraft.set(null);

    if (raw.length > 0) {
      const clamped = Math.min(59, Math.max(0, Number(raw)));
      this.emitTime(this.parsed().hour12, clamped, this.parsed().period);
    }
  }

  onMinuteKeydown(event: KeyboardEvent): void {
    if (event.key === 'ArrowUp') {
      event.preventDefault();
      this.stepMinute(5);
    } else if (event.key === 'ArrowDown') {
      event.preventDefault();
      this.stepMinute(-5);
    }
  }

  stepHour(delta: number): void {
    this.hourDraft.set(null);
    const current = this.parsed();
    const next24 = (current.hour24 + delta + 24) % 24;
    const nextValue = `${String(next24).padStart(2, '0')}:${String(current.minute).padStart(2, '0')}`;
    this.commitValue(nextValue);
  }

  stepMinute(delta: number): void {
    this.minuteDraft.set(null);
    const current = this.parsed();
    const nextMinute = (current.minute + delta + 60) % 60;
    const nextValue = `${String(current.hour24).padStart(2, '0')}:${String(nextMinute).padStart(2, '0')}`;
    this.commitValue(nextValue);
  }

  setPeriod(period: M3TimePeriod): void {
    const current = this.parsed();
    if (current.period === period) return;
    this.emitTime(current.hour12, current.minute, period);
  }

  selectPreset(slot: string): void {
    this.hourDraft.set(null);
    this.minuteDraft.set(null);
    this.commitValue(slot);
  }

  formatChipLabel(slot: string): string {
    const { hour24, hour12, minute, period } = parseTime24h(slot);
    if (this.format() === '24h') {
      return `${String(hour24).padStart(2, '0')}:${String(minute).padStart(2, '0')}`;
    }
    return `${hour12}:${String(minute).padStart(2, '0')} ${period.toLowerCase()}`;
  }

  private emitTime(hour12: number, minute: number, period: M3TimePeriod): void {
    this.commitValue(formatTime24h(hour12, minute, period));
  }

  private commitValue(nextValue: string): void {
    this.value.set(nextValue);
    this.valueChange.emit(nextValue);
  }
}
