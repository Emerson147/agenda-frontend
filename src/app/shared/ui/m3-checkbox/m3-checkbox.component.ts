import {
  Component,
  input,
  output,
  computed,
  signal,
  effect,
  ChangeDetectionStrategy,
  forwardRef,
} from '@angular/core';
import { ControlValueAccessor, NG_VALUE_ACCESSOR } from '@angular/forms';
import { M3StateLayerDirective } from '../m3-state-layer/m3-state-layer.directive';

/**
 * Material Design 3 (M3) Checkbox Component
 * Specifications: https://m3.material.io/components/checkbox/specs
 *
 * Specs:
 * - Container: 18x18dp, corner-extra-small (2dp)
 * - Touch target: 48x48dp minimum
 * - State layer: 40dp circle with M3StateLayerDirective
 * - States: unchecked, checked (primary fill), indeterminate
 * - Implements ControlValueAccessor with reactive setDisabledState
 */
@Component({
  selector: 'm3-checkbox',
  standalone: true,
  imports: [M3StateLayerDirective],
  template: `
    <label class="inline-flex items-center gap-2 cursor-pointer select-none group">
      <!-- Hidden native input for a11y -->
      <input
        type="checkbox"
        class="sr-only"
        [checked]="resolvedChecked()"
        [indeterminate]="indeterminate()"
        [disabled]="effectiveDisabled()"
        [attr.aria-label]="label() ? null : ariaLabel()"
        (change)="onNativeChange($event)"
        (blur)="onTouched()"
      />

      <!-- 48x48dp Touch Target with 40x40dp State Layer -->
      <span class="inline-flex items-center justify-center min-w-12 min-h-12 shrink-0">
        <span
          m3StateLayer
          [color]="stateLayerColor()"
          [disabled]="effectiveDisabled()"
          class="relative inline-flex items-center justify-center w-10 h-10 rounded-md-sys-corner-full">

          <!-- Checkbox Box (18x18dp) -->
          <span [class]="boxClasses()">
            @if (resolvedChecked() && !indeterminate()) {
              <span
                class="material-symbols-rounded text-[14px] leading-none text-md-sys-on-primary animate-in fade-in zoom-in-75 duration-150 ease-md-sys-emphasized relative z-10"
                aria-hidden="true">
                check
              </span>
            }
            @if (indeterminate()) {
              <span
                class="material-symbols-rounded text-[14px] leading-none text-md-sys-on-primary animate-in fade-in duration-150 relative z-10"
                aria-hidden="true">
                remove
              </span>
            }
          </span>
        </span>
      </span>

      @if (label()) {
        <span
          class="m3-body-large text-md-sys-on-surface"
          [class.opacity-38]="effectiveDisabled()">
          {{ label() }}
        </span>
      }
    </label>
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    class: 'inline-block',
  },
  providers: [
    {
      provide: NG_VALUE_ACCESSOR,
      useExisting: forwardRef(() => M3CheckboxComponent),
      multi: true,
    },
  ],
})
export class M3CheckboxComponent implements ControlValueAccessor {
  /** Current checked state */
  checked = input<boolean>(false);

  /** Indeterminate state (shows dash instead of checkmark) */
  indeterminate = input<boolean>(false);

  /** Whether the checkbox is disabled */
  disabled = input<boolean>(false);

  /** Optional label rendered beside the checkbox */
  label = input<string>('');

  /** Accessible label when no visible label */
  ariaLabel = input<string>('');

  /** Emits new checked state */
  checkedChange = output<boolean>();

  private _internalChecked = signal<boolean>(false);
  private _cvaDisabled = signal<boolean>(false);

  protected effectiveDisabled = computed(() => this.disabled() || this._cvaDisabled());
  protected resolvedChecked = computed(() => this._internalChecked());

  protected stateLayerColor = computed<'primary' | 'on-surface'>(() => {
    return this.resolvedChecked() || this.indeterminate() ? 'primary' : 'on-surface';
  });

  private _onChange: (v: boolean) => void = () => {};
  private _onTouched: () => void = () => {};

  constructor() {
    effect(() => this._internalChecked.set(this.checked()));
  }

  protected boxClasses = computed(() => {
    const on = this.resolvedChecked() || this.indeterminate();
    const disabled = this.effectiveDisabled();

    let style = '';
    if (disabled) {
      style = on
        ? 'bg-md-sys-on-surface/38 border-2 border-md-sys-on-surface/38'
        : 'bg-transparent border-2 border-md-sys-on-surface/38';
    } else {
      style = on
        ? 'bg-md-sys-primary border-2 border-md-sys-primary'
        : 'bg-transparent border-2 border-md-sys-on-surface-variant hover:border-md-sys-on-surface';
    }

    return [
      'relative inline-flex items-center justify-center',
      'w-[18px] h-[18px] rounded-[2px]',
      'transition-all duration-150 ease-md-sys-standard',
      style,
    ].join(' ');
  });

  protected onNativeChange(event: Event): void {
    if (this.effectiveDisabled()) return;
    const el = event.target as HTMLInputElement;
    this._internalChecked.set(el.checked);
    this._onChange(el.checked);
    this.checkedChange.emit(el.checked);
  }

  protected onTouched(): void {
    this._onTouched();
  }

  // --- ControlValueAccessor ---

  writeValue(val: boolean): void {
    this._internalChecked.set(!!val);
  }

  registerOnChange(fn: (v: boolean) => void): void {
    this._onChange = fn;
  }

  registerOnTouched(fn: () => void): void {
    this._onTouched = fn;
  }

  setDisabledState(isDisabled: boolean): void {
    this._cvaDisabled.set(isDisabled);
  }
}

