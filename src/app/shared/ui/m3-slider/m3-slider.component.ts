import {
  Component,
  input,
  output,
  computed,
  signal,
  ChangeDetectionStrategy,
  forwardRef,
} from '@angular/core';
import { ControlValueAccessor, NG_VALUE_ACCESSOR } from '@angular/forms';

/**
 * Material Design 3 (M3) Slider Component
 * Specifications: https://m3.material.io/components/sliders/specs
 *
 * Physical Model & Tokens:
 * - Active track: primary, 4dp-16dp height
 * - Inactive track: surface-container-highest / surface-variant, 4dp height
 * - Handle: primary, 20x20dp visible with elevation-1
 * - Touch Target: 44x44dp (min-h-11)
 * - State layer: 40x40dp, primary (8% hover, 12% focus/pressed)
 * - Angular CVA: full two-way reactive forms support including setDisabledState
 */
@Component({
  selector: 'm3-slider',
  standalone: true,
  template: `
    <div
      class="relative flex items-center w-full h-12 group cursor-pointer select-none"
      [class.opacity-38]="effectiveDisabled()"
      [class.pointer-events-none]="effectiveDisabled()">
      
      <!-- Native range input (visually hidden, handles keyboard/ARIA/touch) -->
      <input
        type="range"
        [min]="min()"
        [max]="max()"
        [step]="step()"
        [value]="currentValue()"
        [disabled]="effectiveDisabled()"
        (input)="onInput($event)"
        class="peer absolute inset-0 w-full h-full opacity-0 z-20 cursor-pointer"
        [attr.aria-label]="ariaLabel()"
        [attr.aria-valuenow]="currentValue()"
        [attr.aria-valuemin]="min()"
        [attr.aria-valuemax]="max()" />

      <!-- Inactive Track -->
      <div class="relative w-full h-1 bg-md-sys-surface-variant rounded-md-sys-corner-full overflow-hidden">
        <!-- Active Track -->
        <div
          class="absolute left-0 top-0 bottom-0 bg-md-sys-primary transition-[width] duration-75 ease-out"
          [style.width.%]="progressPercentage()">
        </div>
      </div>

      <!-- Handle / Thumb Container -->
      <div
        class="absolute top-1/2 -translate-y-1/2 -translate-x-1/2 flex items-center justify-center pointer-events-none z-10 transition-[left] duration-75 ease-out"
        [style.left.%]="progressPercentage()"
        style="width: 44px; height: 44px;">
        
        <!-- State layer (Hover / Focus) -->
        <div class="absolute w-10 h-10 rounded-full transition-colors duration-150 group-hover:bg-md-sys-primary/8 peer-focus-visible:bg-md-sys-primary/12"></div>

        <!-- Physical Visible Thumb -->
        <div class="w-5 h-5 bg-md-sys-primary rounded-full shadow-md-sys-elevation-1 transition-transform group-active:scale-110"></div>
      </div>
    </div>
  `,
  providers: [
    {
      provide: NG_VALUE_ACCESSOR,
      useExisting: forwardRef(() => M3SliderComponent),
      multi: true,
    },
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class M3SliderComponent implements ControlValueAccessor {
  min = input<number>(0);
  max = input<number>(100);
  step = input<number>(1);
  disabled = input<boolean>(false);
  ariaLabel = input<string>('Slider');

  value = input<number>(0);
  change = output<number>();

  private _cvaDisabled = signal<boolean>(false);
  protected effectiveDisabled = computed(() => this.disabled() || this._cvaDisabled());

  private _internalValue = signal<number>(0);
  protected currentValue = computed(() => {
    const propVal = this.value();
    return propVal !== 0 ? propVal : this._internalValue();
  });

  protected onChange: (val: number) => void = () => {};
  protected onTouched: () => void = () => {};

  protected progressPercentage = computed(() => {
    const min = this.min();
    const max = this.max();
    const val = this.currentValue();
    if (max <= min) return 0;
    const bounded = Math.max(min, Math.min(max, val));
    return ((bounded - min) / (max - min)) * 100;
  });

  protected onInput(event: Event): void {
    const inputEle = event.target as HTMLInputElement;
    const val = parseFloat(inputEle.value);
    this._internalValue.set(val);
    this.onChange(val);
    this.change.emit(val);
  }

  // CVA Implementation
  writeValue(obj: any): void {
    if (typeof obj === 'number') {
      this._internalValue.set(obj);
    }
  }

  registerOnChange(fn: any): void {
    this.onChange = fn;
  }

  registerOnTouched(fn: any): void {
    this.onTouched = fn;
  }

  setDisabledState(isDisabled: boolean): void {
    this._cvaDisabled.set(isDisabled);
  }
}
