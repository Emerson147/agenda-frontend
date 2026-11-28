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

/**
 * Material Design 3 (M3) Switch Component
 * Specifications: https://m3.material.io/components/switch/specs
 *
 * Specs:
 * - Touch Target: 48x48dp minimum
 * - Track: 52x32dp, corner-full
 * - Thumb (unselected without icon): 16dp
 * - Thumb (selected or with icon): 24dp
 * - Icon on thumb: 16dp
 * - Colors: primary (selected), surface-container-highest (unselected)
 * - Implements ControlValueAccessor with reactive setDisabledState
 */
@Component({
  selector: 'm3-switch',
  standalone: true,
  template: `
    <button
      type="button"
      role="switch"
      [attr.aria-checked]="resolvedChecked()"
      [attr.aria-label]="ariaLabel()"
      [attr.aria-disabled]="effectiveDisabled()"
      [disabled]="effectiveDisabled() || null"
      [class]="buttonWrapperClasses()"
      (click)="toggle()"
      (keydown.space)="toggle(); $event.preventDefault()">

      <!-- Track (52x32dp) -->
      <span [class]="trackClasses()">
        <!-- Thumb -->
        <span [class]="thumbClasses()">
          @if (checkedIcon() && resolvedChecked()) {
            <span class="material-symbols-rounded text-[16px] leading-none shrink-0" aria-hidden="true">
              {{ checkedIcon() }}
            </span>
          } @else if (uncheckedIcon() && !resolvedChecked()) {
            <span class="material-symbols-rounded text-[16px] leading-none shrink-0" aria-hidden="true">
              {{ uncheckedIcon() }}
            </span>
          }
        </span>
      </span>
    </button>
  `,
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    class: 'inline-flex items-center justify-center',
  },
  providers: [
    {
      provide: NG_VALUE_ACCESSOR,
      useExisting: forwardRef(() => M3SwitchComponent),
      multi: true,
    },
  ],
})
export class M3SwitchComponent implements ControlValueAccessor {
  /** Current checked state (two-way bindable) */
  checked = input<boolean>(false);

  /** Whether the switch is disabled */
  disabled = input<boolean>(false);

  /** Icon shown on thumb when checked (Material Symbols name) */
  checkedIcon = input<string>('');

  /** Icon shown on thumb when unchecked (Material Symbols name) */
  uncheckedIcon = input<string>('');

  /** Accessible label */
  ariaLabel = input<string>('Toggle');

  /** Emits the new boolean state when toggled */
  checkedChange = output<boolean>();

  private _internalChecked = signal<boolean>(false);
  private _cvaDisabled = signal<boolean>(false);

  protected effectiveDisabled = computed(() => this.disabled() || this._cvaDisabled());
  protected resolvedChecked = computed(() => this._internalChecked());

  private _onChange: (v: boolean) => void = () => {};
  private _onTouched: () => void = () => {};

  constructor() {
    effect(() => this._internalChecked.set(this.checked()));
  }

  protected buttonWrapperClasses = computed(() => {
    return [
      'relative inline-flex items-center justify-center',
      'min-w-12 min-h-12 p-1.5', // 48x48dp minimum accessible touch target
      'cursor-pointer outline-none bg-transparent border-0',
      'focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:ring-md-sys-primary/60 rounded-md-sys-corner-full',
      'disabled:pointer-events-none disabled:opacity-38',
    ].join(' ');
  });

  protected trackClasses = computed(() => {
    const on = this.resolvedChecked();
    const disabled = this.effectiveDisabled();

    return [
      'relative inline-flex items-center shrink-0',
      'w-[52px] h-8 rounded-md-sys-corner-full',
      'transition-all duration-200 ease-md-sys-standard',
      on
        ? (disabled ? 'bg-md-sys-on-surface/12' : 'bg-md-sys-primary')
        : (disabled
            ? 'bg-transparent border-2 border-md-sys-on-surface/12'
            : 'bg-md-sys-surface-container-highest border-2 border-md-sys-outline'),
    ].join(' ');
  });

  protected thumbClasses = computed(() => {
    const on = this.resolvedChecked();
    const hasIcon = on ? !!this.checkedIcon() : !!this.uncheckedIcon();
    const disabled = this.effectiveDisabled();

    // Spec: With icon or selected = 24dp (w-6 h-6). Unselected without icon = 16dp (w-4 h-4).
    const size = on || hasIcon ? 'w-6 h-6' : 'w-4 h-4';
    const translation = on
      ? 'translate-x-[24px]'
      : (hasIcon ? 'translate-x-[2px]' : 'translate-x-[4px]');

    let colors = '';
    if (disabled) {
      colors = on
        ? 'bg-md-sys-surface text-md-sys-on-surface/38'
        : 'bg-md-sys-on-surface/38 text-md-sys-surface';
    } else {
      colors = on
        ? 'bg-md-sys-on-primary text-md-sys-on-primary-container'
        : 'bg-md-sys-outline text-md-sys-surface-container-highest';
    }

    return [
      'inline-flex items-center justify-center',
      'rounded-md-sys-corner-full',
      'transition-all duration-200 ease-md-sys-emphasized',
      'shadow-md-sys-elevation-1',
      size,
      translation,
      colors,
    ].join(' ');
  });

  protected toggle(): void {
    if (this.effectiveDisabled()) return;
    const next = !this.resolvedChecked();
    this._internalChecked.set(next);
    this._onChange(next);
    this._onTouched();
    this.checkedChange.emit(next);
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

